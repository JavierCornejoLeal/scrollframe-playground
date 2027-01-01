#!/usr/bin/env python3
"""Restore dist/site from the artifact a trusted run already built and smoke-tested for this tree.

Runs in ci.yml on a push or manual run on main, right after a checkout with fetch-depth 2, from
the repository root. Reuses the site only when every fact below holds; on any doubt it exits 1
without dist/site and the workflow builds and tests everything again.

  * HEAD is GITHUB_SHA, a merge with exactly two parents BASE HEADP and the tree of HEADP, and
    neither producer workflow nor this script changed between BASE and HEAD.
  * GitHub lists exactly one merged pull request whose merge commit is HEAD, from this repository
    (no fork) into main, at exactly BASE and HEADP.
  * Its author is the personal owner of the repository (the ci.yml pull_request run for HEADP) or
    github-actions[bot] on bot/scrollframe-update-<run ID> (that scrollframe-update.yml run on
    main at BASE; it dispatched this run from its last step, so it gets a short wait to finish).
  * That run is attempt 1 and succeeded, and its producer job succeeded including the step
    'Upload verified site'.
  * The run has exactly one unexpired artifact site-<tree>-<BASE>-<HEADP>-<run ID>-1; its zip,
    downloaded by numeric ID, matches the SHA-256 digest GitHub recorded, holds only safe regular
    files and directories within the size limits and every expected page.

Then the site is extracted beside dist/site and moved into place, and stdout is exactly
'verified'. Needs GH_TOKEN (actions: read, contents: read, pull-requests: read), GITHUB_SHA,
GITHUB_REF, GITHUB_REPOSITORY, GITHUB_REPOSITORY_ID and GITHUB_EVENT_NAME. Never prints the token.
RESTORE_SITE_WAIT_SECONDS (default 60, at most 120) and RESTORE_SITE_POLL_SECONDS (default 5)
bound the wait for the updater run.
"""

import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import zipfile

PRODUCERS = ('.github/workflows/ci.yml', '.github/workflows/scrollframe-update.yml', 'scripts/restore-site.py')
HUMAN_JOB = 'Install, build and smoke-test the five demos and the examples'
BOT_JOB = 'Build and smoke-test the candidate'
BOT = 'github-actions[bot]'
STEP = 'Upload verified site'
SITE = 'dist/site'
MAX_ZIP = 2 << 30
MAX_TOTAL = 4 << 30
MAX_ENTRIES = 100_000
SHA = re.compile(r'[0-9a-f]{40}')
NAME = re.compile(r'[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})/[A-Za-z0-9._-]{1,100}')
PROPOSAL = re.compile(r'bot/scrollframe-update-([1-9][0-9]{0,19})')
WAITING = ('queued', 'in_progress', 'waiting', 'pending', 'requested')


class Refused(Exception):
    pass


def check(condition, reason):
    if not condition:
        raise Refused(reason)


def git(*args):
    result = subprocess.run(('git', *args), capture_output=True, text=True, timeout=30, check=False)
    check(result.returncode == 0, 'git ' + args[0] + ' falló.')
    return result.stdout.strip()


def environment():
    env = os.environ
    check(env.get('GH_TOKEN'), 'Falta GH_TOKEN.')
    check(env.get('GITHUB_EVENT_NAME') in ('push', 'workflow_dispatch'), 'Solo para push o ejecución manual.')
    check(env.get('GITHUB_REF') == 'refs/heads/main', 'Solo en refs/heads/main.')
    sha = env.get('GITHUB_SHA', '')
    check(SHA.fullmatch(sha), 'GITHUB_SHA inválido.')
    repo = env.get('GITHUB_REPOSITORY', '')
    check(NAME.fullmatch(repo) and repo.split('/')[1] not in ('.', '..'), 'GITHUB_REPOSITORY inválido.')
    repo_id = env.get('GITHUB_REPOSITORY_ID', '')
    check(re.fullmatch(r'[1-9][0-9]{0,19}', repo_id), 'GITHUB_REPOSITORY_ID inválido.')
    return sha, repo, int(repo_id)


def commits(sha):
    check(git('rev-parse', '--verify', 'HEAD^{commit}') == sha, 'HEAD no es GITHUB_SHA.')
    check(git('status', '--porcelain', '--untracked-files=no') == '', 'El checkout tiene cambios.')
    line = git('rev-list', '--parents', '-n', '1', sha).split()
    check(len(line) == 3 and all(SHA.fullmatch(p) for p in line), 'HEAD no es un merge de dos padres.')
    base, head = line[1], line[2]
    tree = git('rev-parse', sha + '^{tree}')
    check(SHA.fullmatch(tree) and tree == git('rev-parse', head + '^{tree}'), 'El merge cambia el árbol de la rama.')
    result = subprocess.run(('git', 'diff', '--quiet', base, sha, '--', *PRODUCERS), capture_output=True,
                            timeout=30, check=False)
    check(result.returncode == 0, 'El merge cambia los workflows productores.')
    return base, head, tree


def gh(endpoint):
    result = subprocess.run(('gh', 'api', endpoint), capture_output=True, timeout=30, check=False)
    check(result.returncode == 0, 'La API de GitHub no respondió a ' + endpoint + '.')
    try:
        return json.loads(result.stdout)
    except ValueError:
        raise Refused('Respuesta inválida de ' + endpoint + '.') from None


def same_repo(value, repo, repo_id):
    return isinstance(value, dict) and value.get('id') == repo_id and value.get('full_name') == repo


def pull_request(api, repo, repo_id, sha, base, head):
    listed = gh(f'{api}/commits/{sha}/pulls')
    check(isinstance(listed, list), 'Lista de pull requests inválida.')
    matches = [p for p in listed if isinstance(p, dict) and p.get('merge_commit_sha') == sha]
    check(len(matches) == 1, 'No hay un único pull request integrado en este merge.')
    number = matches[0].get('number')
    check(type(number) is int and number > 0, 'Número de pull request inválido.')
    pr = gh(f'{api}/pulls/{number}')
    check(isinstance(pr, dict) and pr.get('number') == number, 'Pull request inválido.')
    check(pr.get('state') == 'closed' and pr.get('merged') is True and pr.get('merge_commit_sha') == sha,
          'El pull request no está integrado en este merge.')
    pr_head, pr_base = pr.get('head') or {}, pr.get('base') or {}
    check(pr_head.get('sha') == head and pr_base.get('sha') == base, 'El pull request no es BASE y HEAD exactos.')
    check(pr_base.get('ref') == 'main' and isinstance(pr_head.get('ref'), str), 'El pull request no va a main.')
    check(same_repo(pr_head.get('repo'), repo, repo_id) and same_repo(pr_base.get('repo'), repo, repo_id),
          'El pull request viene de otro repositorio.')
    return pr


def owner_run(api, repo, repo_id, pr, head):
    owner = (pr['base']['repo'].get('owner') or {})
    user = pr.get('user') or {}
    check(owner.get('type') == 'User' and owner.get('login') == repo.split('/')[0], 'El repositorio no es personal.')
    check(user.get('type') == 'User' and user.get('login') == owner.get('login')
          and type(user.get('id')) is int and user.get('id') == owner.get('id'), 'Autor no confiable.')
    listed = gh(f'{api}/actions/workflows/ci.yml/runs?event=pull_request&head_sha={head}&status=success&per_page=100')
    runs = listed.get('workflow_runs') if isinstance(listed, dict) else None
    check(isinstance(runs, list), 'Lista de ejecuciones inválida.')
    expected = dict(path='.github/workflows/ci.yml', event='pull_request', head_sha=head,
                    head_branch=pr['head']['ref'], status='completed', conclusion='success')
    runs = [r for r in runs if isinstance(r, dict) and matches(r, expected, repo, repo_id)]
    check(runs, 'Ninguna ejecución de ci.yml verificó este pull request.')
    # Newest first: a run that does not hold the exact artifact is skipped, never trusted.
    return sorted(runs, key=lambda r: r['id'], reverse=True), HUMAN_JOB


def matches(run, expected, repo, repo_id):
    return (type(run.get('id')) is int and run['id'] > 0 and run.get('run_attempt') == 1
            and all(run.get(k) == v for k, v in expected.items())
            and same_repo(run.get('repository'), repo, repo_id)
            and same_repo(run.get('head_repository'), repo, repo_id))


def bot_run(api, repo, repo_id, pr, base):
    user = pr.get('user') or {}
    check(user.get('login') == BOT and user.get('type') == 'Bot', 'Autor no confiable.')
    proposal = PROPOSAL.fullmatch(pr['head']['ref'])
    check(proposal, 'La rama no es una propuesta del actualizador.')
    run_id = int(proposal.group(1))
    wait = min(max(number('RESTORE_SITE_WAIT_SECONDS', 60), 0), 120)
    poll = min(max(number('RESTORE_SITE_POLL_SECONDS', 5), 0), 30)
    deadline = time.monotonic() + wait
    expected = dict(id=run_id, path='.github/workflows/scrollframe-update.yml', head_sha=base, head_branch='main')
    while True:
        run = gh(f'{api}/actions/runs/{run_id}')
        check(isinstance(run, dict) and run.get('event') in ('schedule', 'workflow_dispatch')
              and matches(run, expected, repo, repo_id), 'La ejecución del actualizador no corresponde.')
        if run.get('status') != 'completed' and run.get('status') in WAITING and time.monotonic() < deadline:
            time.sleep(poll)
            continue
        check(run.get('status') == 'completed' and run.get('conclusion') == 'success',
              'La ejecución del actualizador no terminó bien.')
        return [run], BOT_JOB


def number(name, default):
    value = os.environ.get(name, '')
    return int(value) if re.fullmatch(r'[0-9]{1,4}', value) else default


def job_passed(api, run, job_name):
    listed = gh(f'{api}/actions/runs/{run["id"]}/attempts/1/jobs?per_page=100')
    jobs = listed.get('jobs') if isinstance(listed, dict) else None
    check(isinstance(jobs, list), 'Lista de jobs inválida.')
    jobs = [j for j in jobs if isinstance(j, dict) and j.get('name') == job_name]
    if len(jobs) != 1:
        return False
    job = jobs[0]
    steps = [s for s in job.get('steps') or [] if isinstance(s, dict) and s.get('name') == STEP]
    return (job.get('status') == 'completed' and job.get('conclusion') == 'success' and job.get('run_id') == run['id']
            and job.get('run_attempt') == 1 and job.get('head_sha') == run['head_sha'] and len(steps) == 1
            and steps[0].get('status') == 'completed' and steps[0].get('conclusion') == 'success')


def artifact(api, run, name, repo_id):
    listed = gh(f'{api}/actions/runs/{run["id"]}/artifacts?name={name}&per_page=100')
    found = listed.get('artifacts') if isinstance(listed, dict) else None
    if not isinstance(found, list) or listed.get('total_count') != 1 or len(found) != 1:
        return None
    item = found[0]
    origin = item.get('workflow_run') or {}
    digest = re.fullmatch(r'sha256:([0-9a-f]{64})', str(item.get('digest', '')))
    size = item.get('size_in_bytes')
    if not (item.get('name') == name and item.get('expired') is False and type(item.get('id')) is int
            and item['id'] > 0 and digest and type(size) is int and 0 < size <= MAX_ZIP
            and origin.get('id') == run['id'] and origin.get('head_sha') == run['head_sha']
            and origin.get('head_branch') == run['head_branch'] and origin.get('repository_id') == repo_id
            and origin.get('head_repository_id') == repo_id):
        return None
    return item['id'], digest.group(1)


def download(api, artifact_id, digest, path):
    hasher = hashlib.sha256()
    total = 0
    with open(path, 'wb') as out, subprocess.Popen(('gh', 'api', f'{api}/actions/artifacts/{artifact_id}/zip'),
                                                    stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        deadline = time.monotonic() + 120
        try:
            while chunk := proc.stdout.read(1 << 20):
                total += len(chunk)
                check(total <= MAX_ZIP and time.monotonic() < deadline, 'Descarga demasiado grande o lenta.')
                hasher.update(chunk)
                out.write(chunk)
            check(proc.wait(timeout=max(deadline - time.monotonic(), 1)) == 0, 'No se pudo descargar el artefacto.')
        finally:
            if proc.poll() is None:
                proc.kill()
    check(hasher.hexdigest() == digest, 'El artefacto no coincide con su digest.')


def safe_entries(archive):
    infos = archive.infolist()
    check(0 < len(infos) <= MAX_ENTRIES, 'Cantidad de entradas inválida.')
    seen, parents, files, total = set(), set(), [], 0
    for info in infos:
        name = info.filename
        is_dir = name.endswith('/')
        parts = (name[:-1] if is_dir else name).split('/')
        check(name == info.orig_filename and not name.startswith('/') and '\\' not in name
              and all(p not in ('', '.', '..') and p.isprintable() and len(p.encode()) <= 255 for p in parts),
              'Ruta insegura en el artefacto.')
        mode = info.external_attr >> 16
        kind = stat.S_IFMT(mode)
        check(info.create_system != 3 or kind in (0, stat.S_IFDIR if is_dir else stat.S_IFREG), 'Entrada no regular.')
        check(not info.flag_bits & 1 and info.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
              'Entrada cifrada o comprimida de forma no admitida.')
        key = '/'.join(parts).casefold()
        check(key not in seen, 'Entrada duplicada en el artefacto.')
        seen.add(key)
        parents.update('/'.join(parts[:i]).casefold() for i in range(1, len(parts)))
        if not is_dir:
            total += info.file_size
            check(total <= MAX_TOTAL, 'El sitio es demasiado grande.')
            files.append((info, parts, key))
    check(not any(key in parents for _, _, key in files), 'Un archivo choca con un directorio.')
    return files, total


def extract(zip_path, target, products):
    try:
        archive = zipfile.ZipFile(zip_path)
    except zipfile.BadZipFile:
        raise Refused('El artefacto no es un zip válido.') from None
    with archive:
        files, limit = safe_entries(archive)
        os.mkdir(target, 0o755)
        written = 0
        for info, parts, _ in files:
            parent = target
            for part in parts[:-1]:
                parent = os.path.join(parent, part)
                if not os.path.isdir(parent) or os.path.islink(parent):
                    os.mkdir(parent, 0o755)
            path = os.path.join(parent, parts[-1])
            with archive.open(info) as source, open(path, 'xb') as out:
                size = 0
                while chunk := source.read(1 << 20):
                    size += len(chunk)
                    written += len(chunk)
                    check(size <= info.file_size and written <= limit, 'Entrada mayor que lo declarado.')
                    out.write(chunk)
                check(size == info.file_size, 'Entrada incompleta.')
            os.chmod(path, 0o644)
    pages = ['index.html', 'sequence/manifest.json', *(f'{demo}/index.html' for demo in
             ('html', 'react', 'next', 'angular', 'vue')), *(f'examples/{slug}/index.html' for slug in products)]
    for page in pages:
        path = os.path.join(target, page)
        check(os.path.lexists(path) and stat.S_ISREG(os.lstat(path).st_mode) and os.lstat(path).st_size > 0,
              'Falta ' + page + ' en el artefacto.')


def products():
    with open('scripts/home.mjs', encoding='utf8') as source:
        found = re.search(r'export const products = \[([^\]]*)\]', source.read())
    slugs = re.findall(r"'([a-z0-9-]+)'", found.group(1)) if found else []
    check(slugs, 'No se encuentran los productos en scripts/home.mjs.')
    return slugs


def install(zip_path, slugs):
    check(not os.path.lexists(SITE), 'dist/site ya existe.')
    created = not os.path.lexists('dist')
    if created:
        os.mkdir('dist', 0o755)
    check(os.path.isdir('dist') and not os.path.islink('dist'), 'dist no es un directorio.')
    staging = tempfile.mkdtemp(prefix='.restore-site-', dir='dist')
    try:
        extract(zip_path, os.path.join(staging, 'site'), slugs)
        check(not os.path.lexists(SITE), 'dist/site apareció durante la restauración.')
        os.rename(os.path.join(staging, 'site'), SITE)
    finally:
        shutil.rmtree(staging, ignore_errors=True)
        if created:
            try:
                os.rmdir('dist')  # Only the dist created here, and only when empty.
            except OSError:
                pass


def main():
    check(len(sys.argv) == 1, 'Uso: python3 scripts/restore-site.py')
    sha, repo, repo_id = environment()
    check(not os.path.lexists(SITE), 'dist/site ya existe.')
    base, head, tree = commits(sha)
    slugs = products()
    api = 'repos/' + repo
    pr = pull_request(api, repo, repo_id, sha, base, head)
    if (pr.get('user') or {}).get('login') == BOT:
        runs, job_name = bot_run(api, repo, repo_id, pr, base)
    else:
        runs, job_name = owner_run(api, repo, repo_id, pr, head)
    for run in runs:
        name = f'site-{tree}-{base}-{head}-{run["id"]}-1'
        found = job_passed(api, run, job_name) and artifact(api, run, name, repo_id)
        if not found:
            continue
        with tempfile.TemporaryDirectory(prefix='restore-site-') as scratch:
            zip_path = os.path.join(scratch, 'site.zip')
            download(api, found[0], found[1], zip_path)
            install(zip_path, slugs)
        print('verified')
        return 0
    raise Refused('Ninguna ejecución tiene el artefacto verificado de este árbol.')


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Refused as error:
        print('Sin sitio reutilizable: ' + str(error), file=sys.stderr)
    except Exception as error:  # Any surprise falls back to the full build; no details, no secrets.
        print('Sin sitio reutilizable: error inesperado (' + type(error).__name__ + ').', file=sys.stderr)
    sys.exit(1)
