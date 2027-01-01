import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const jobs = file => parse(readFileSync(new URL('../.github/workflows/' + file + '.yml', import.meta.url), 'utf8')).jobs;
const { demos, deploy } = jobs('ci');
const { candidate } = jobs('scrollframe-update');
const production = "github.ref == 'refs/heads/main' && github.event_name != 'pull_request'";

test('both producers bind the site to the checkout before running any build commands', () => {
  for (const [producer, base, head] of [
    [demos, 'github.event.pull_request.base.sha', 'github.event.pull_request.head.sha'],
    [candidate, 'needs.update.outputs.base', 'needs.propose.outputs.sha'],
  ]) {
    const [checkout, source] = producer.steps;
    assert.ok(checkout.uses.startsWith('actions/checkout@'));
    assert.equal(checkout.with['persist-credentials'], false);
    assert.equal(source.id, 'source');
    assert.equal(source.if, producer === demos ? "github.event_name == 'pull_request'" : undefined);
    assert.deepEqual(source.env, { BASE: '${{ ' + base + ' }}', HEAD_SHA: '${{ ' + head + ' }}' });
    assert.equal(source.run.trim(), `tree=$(git rev-parse 'HEAD^{tree}')
echo "name=site-$tree-$BASE-$HEAD_SHA-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" >> "$GITHUB_OUTPUT"`);
    const upload = producer.steps.find(s => s.name === 'Upload verified site');
    assert.ok(upload.uses.startsWith('actions/upload-artifact@'));
    assert.equal(upload.with.name, "${{ steps.source.outputs.name || 'site' }}");
    assert.equal(upload.with.path, 'dist/site');
    assert.equal(upload.with['if-no-files-found'], 'error');
    assert.equal(upload.if, undefined);
    const smoke = producer.steps.findIndex(s => s.run === 'scripts/ci-smoke.sh');
    assert.ok(smoke >= 0 && producer.steps.indexOf(upload) > smoke);
  }
  assert.equal(demos.outputs.site, "${{ steps.source.outputs.name || 'site' }}");
  assert.equal(deploy.steps.find(s => s.uses?.startsWith('actions/download-artifact@')).with.name,
    '${{ needs.demos.outputs.site }}');
});

test('only main can reuse and only a verified site bypasses local validation', () => {
  const restore = demos.steps[2];
  assert.equal(restore.id, 'reuse');
  assert.equal(restore.if, production);
  assert.equal(demos.steps[0].with['fetch-depth'], 2);
  assert.deepEqual(demos.permissions, { contents: 'read', actions: 'read', 'pull-requests': 'read' });
  assert.deepEqual(restore.env, { GH_TOKEN: '${{ github.token }}' });
  assert.match(restore.run, /if result=\$\(timeout 180s python3 scripts\/restore-site\.py\) && \[ "\$result" = verified \]; then\s+echo "hit=true" >> "\$GITHUB_OUTPUT"/);
  assert.match(restore.run, /else\s+rm -rf dist\/site/);
  const end = demos.steps.findIndex(s => s.name === 'Upload verified site');
  assert.ok(end > 3);
  for (const step of demos.steps.slice(3, end)) {
    assert.match(step.if, /^steps\.reuse\.outputs\.hit != 'true'(?: && .+)?$/);
  }
  assert.doesNotMatch(JSON.stringify(candidate), /steps\.reuse|restore-site/);
  assert.equal(deploy.needs, 'demos');
  assert.ok(deploy.steps.some(s => s.run === 'scripts/vercel-deploy.sh "$MODE"'));
});

test('saves the media of a reused site for later pull requests without delaying the deploy', () => {
  const cache = jobs('ci')['media-cache'];
  assert.equal(demos.outputs.reused, '${{ steps.reuse.outputs.hit }}');
  assert.equal(cache.if, "needs.demos.outputs.reused == 'true'");
  assert.equal(cache.needs, 'demos');
  const named = (steps, name) => steps.find(s => s.name === name);
  assert.equal(named(cache.steps, 'Compute the media cache keys').run, 'node scripts/ci-media-key.mjs >> "$GITHUB_OUTPUT"');
  // The same paths and keys the validation restores.
  for (const name of ['Cache the sample sequence', 'Cache the example frames']) {
    const { if: guarded, ...validation } = named(demos.steps, name);
    const { if: miss, ...saved } = named(cache.steps, name);
    assert.deepEqual(saved, validation);
    assert.equal(guarded, "steps.reuse.outputs.hit != 'true' && " + miss);
  }
  assert.equal(named(cache.steps, 'Take the media from the site').run,
    'mv dist/site/sequence dist/sequence && mv dist/site/examples examples/public');
});
