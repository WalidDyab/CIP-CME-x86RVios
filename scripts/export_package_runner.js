'use strict';
// Generates real export packages from realistic EE 322 sessions (used by the Python/Office validators and the review demo).
// Usage: node scripts/export_package_runner.js <outDir> <scenario>
// Scenarios: demo | single_so1 | multi_so | same_so | five | draft
const fs = require('fs');
const path = require('path');
const JSZip = require('../assets/vendor/jszip.min.js');
const F = require('./export_test_fixture.js');
const EM = require('../assets/assessment-export-model.js');
const XW = require('../assets/qac-workbook-exporter.js');
const DX = require('../assets/assessment-docx-exporter.js');

const SCENARIOS = {
  demo: { keys: ['C', 'A'], opts: {
    C: { label: 'Microcontroller design project', title: 'EE 322 Design Project: Sensor-Controlled Embedded System',
      justification: 'The team project asks students to define needs, design a datapath and a finite-state-machine controller, justify alternatives, and evaluate the design against its requirements, which is how PI21 is demonstrated in this course.',
      values: { APPLICATION_1: 'a temperature-controlled fan for a server cabinet', DESIGN_FORM_1: 'a VHDL description with a block diagram', NEEDS: 'keep cabinet temperature below 40 degrees Celsius using a 4-bit speed setting', PART_ALLOCATION: 'each member owns one block (ALU, register file or controller) and presents it', SPEC_1: 'an 8-bit ALU with carry and zero flags, a 4-entry register file, and a controller that updates the fan speed every 100 ms', SYSTEM_1: 'a small processor-style controller that reads one temperature sample and sets the fan speed', TEAM_SIZE: 'three or four students' } },
    A: { label: 'Assembly simulation assignment', title: 'EE 322 Assignment: Simulating a Memory-Mapped I/O Routine',
      justification: 'The simulation assignment requires each student to identify the requirements of a memory-mapped I/O routine, build a model of it, and analyse the simulated behaviour, covering PI11 to PI13.' } } },
  single_so1: { keys: ['A'] },
  multi_so: { keys: ['E', 'C', 'A'] },
  same_so: { keys: ['A', 'B'] },
  five: { keys: ['A', 'B', 'C', 'D', 'E'] },
  draft: { keys: ['C', 'A'], opts: { C: { leavePlaceholders: true } } }
};

async function main() {
  const [outDir, scenarioName] = process.argv.slice(2);
  const sc = SCENARIOS[scenarioName];
  if (!outDir || !sc) throw new Error('usage: export_package_runner.js <outDir> <' + Object.keys(SCENARIOS).join('|') + '>');
  fs.mkdirSync(outDir, { recursive: true });
  const data = F.loadData(), engine = F.Engine.create(data);
  const state = F.session(data, engine, sc.keys, sc.opts);
  const ctx = { data, state, settings: F.settings(), manifest: F.manifest, mapping: F.mapping };
  const snap = EM.buildWithDefaults(ctx);
  const plan = await EM.planWorkbooks(ctx, snap, JSZip, async e => F.templateBytes(e));
  const report = { scenario: scenarioName, gate: snap.gate, snapshot_id: snap.id, issues: snap.issues, notices: snap.notices, files: [] };
  const draft = !snap.gate.can_final;
  if (!draft) {
    for (const p of plan) {
      const r = await XW.populate(JSZip, p.bytes, p.entry, F.mapping.templates.find(t => t.so === p.so), p.texts);
      if (!r.ok) { report.files.push({ so: p.so, ok: false, issues: r.issues }); continue; }
      fs.writeFileSync(path.join(outDir, p.file_name), r.bytes);
      report.files.push({ so: p.so, file: p.file_name, ok: true, texts: p.texts, report: r.report });
    }
  }
  const wordName = EM.wordFileName(snap.course.code, snap.term, draft);
  fs.writeFileSync(path.join(outDir, wordName), await DX.build(JSZip, snap, { draft }));
  report.files.push({ word: wordName, draft });
  const draftText = F.M.serialize(state, Object.assign({}, ctx.settings, { package_ref: snap.id }));
  fs.writeFileSync(path.join(outDir, 'workspace-draft.json'), draftText);
  if (!draft) {
    // reopen the saved draft and regenerate: every file must be byte-identical
    const crypto = require('crypto');
    const r = F.M.prepareImport(draftText, { data, engine });
    const ctx2 = { data, state: r.state, settings: r.export_settings, manifest: F.manifest, mapping: F.mapping };
    const snap2 = EM.buildWithDefaults(ctx2);
    const plan2 = await EM.planWorkbooks(ctx2, snap2, JSZip, async e => F.templateBytes(e));
    const same = [];
    for (const p of plan2) {
      const x = await XW.populate(JSZip, p.bytes, p.entry, F.mapping.templates.find(t => t.so === p.so), p.texts);
      same.push(fs.readFileSync(path.join(outDir, p.file_name)).equals(Buffer.from(x.bytes)));
    }
    const w2 = Buffer.from(await DX.build(JSZip, snap2, { draft: false }));
    same.push(fs.readFileSync(path.join(outDir, wordName)).equals(w2));
    report.roundtrip = { status: r.status, package_reference_equal: snap2.id === snap.id, all_files_byte_identical: same.every(Boolean), files_compared: same.length };
    fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
    console.log('roundtrip', JSON.stringify(report.roundtrip));
  }
  fs.writeFileSync(path.join(outDir, 'snapshot.json'), JSON.stringify(snap, null, 2));
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ gate: snap.gate.level, can_final: snap.gate.can_final, files: report.files.map(f => f.file || f.word || f.so), issues: snap.issues.map(i => i.message) }));
}
main().catch(e => { console.error(e); process.exit(1); });
