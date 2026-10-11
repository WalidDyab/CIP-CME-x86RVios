'use strict';
// Generates real export packages from realistic EE 322 sessions (used by the Python/Office validators and the review demo).
// Usage: node scripts/export_package_runner.js <outDir> <scenario>
// Scenarios: demo | single_so1 | multi_so | same_so | five | draft | ee351 | ee351_five | ee351_single
const fs = require('fs');
const path = require('path');
const JSZip = require('../assets/vendor/jszip.min.js');
const F = require('./export_test_fixture.js');
const EM = require('../assets/assessment-export-model.js');
const XW = require('../assets/qac-workbook-exporter.js');
const DX = require('../assets/assessment-docx-exporter.js');

// Illustrative instructor content for the EE 351 sample packages (written for the demonstration; not approved course content).
const EE351_OPTS = {
  S1: { title: 'EE 351 Homework: Noise and Bandwidth in an Amplitude-Modulated Link', justification: 'The assignment asks each student to solve a specified amplitude-modulated link problem and to evaluate the effect of channel noise and limited bandwidth on the received signal analytically and by simulation, which covers PI11 to PI13.',
    values: { SYSTEM_1: 'an amplitude-modulated broadcast link in which a 5 kHz message signal is received after transmission over a noisy channel', SYSTEM_PARAMETERS_1: 'message bandwidth 5 kHz, carrier frequency 1 MHz, modulation index 0.8, channel bandwidth 12 kHz and additive white Gaussian noise', REQUIREMENTS_1: 'the message is recovered with an output signal-to-noise ratio that the student must state and justify', PERFORMANCE_MEASURE_1: 'output signal-to-noise ratio of the demodulated message', SIMULATION_TOOL_1: 'Python with NumPy and SciPy' } },
  S2: { title: 'EE 351 Simulation Assignment: Channel Model and Solution for an FM Link', justification: 'Students formulate a mathematical model of a distorting, noisy channel for a frequency-modulated signal and solve a bandwidth and recovery problem from stated parameters using simulation, covering PI12 and PI13.',
    values: { SYSTEM_1: 'an FM link carrying a 15 kHz message over a noisy, band-limited channel', SPEC_1: 'frequency deviation 75 kHz, message bandwidth 15 kHz, channel bandwidth to be determined and received noise power given', PROBLEM_1: 'recovering the message from the FM signal at the receiver output', SYSTEM_PARAMETERS_1: 'frequency deviation 75 kHz, message bandwidth 15 kHz, carrier 100 MHz', REQUIREMENTS_1: 'the channel bandwidth is sufficient for the stated deviation and the received message is recoverable' } },
  S3: { title: 'EE 351 Laboratory Project: SDR Link Design and Reporting', justification: 'The team designs and tests a small software-defined-radio link in the laboratory and communicates the measured results to two different audiences, which evidences PI21 for design and PI31 to PI33 for communication.',
    values: { SYSTEM_1: 'a two-radio analog link that transmits and receives a short audio message using software-defined radios', SDR_PLATFORM_1: 'the software-defined radio kit used in the laboratory sessions', SPEC_1: 'carrier frequency in the permitted laboratory band, occupied bandwidth within the stated limit and an audible recovered message', AUDIENCES_1: 'fellow students and the course instructor as a technical reviewer', COMM_FORM_1: 'a written report and a short team presentation', COMMUNICATION_PRODUCT: 'written report with a short team presentation', TEAM_SIZE: 'four students', PART_ALLOCATION: 'each member owns one stage: transmitter, channel and measurement, receiver, or reporting' } },
  S4: { title: 'EE 351 Quiz: Modulation and Demodulation', justification: 'A short quiz on explaining modulation and demodulation in the time and frequency domains, in the context of one problem.', values: { PROBLEM_1: 'a double-sideband suppressed-carrier link whose receiver multiplies by a local carrier' } },
  S5: { title: 'EE 351 Laboratory Report: Communicating Experimental Results', justification: 'The team reports measured results of its communication-system experiment for a technical and a non-technical audience.', values: { EXPERIMENTS_1: 'the measured spectra of an amplitude-modulated signal', AUDIENCES_1: 'a technical reviewer and a non-specialist reader', COMM_FORM_1: 'a laboratory report with a one-page summary', COMMUNICATION_PRODUCT: 'laboratory report', TEAM_SIZE: 'three students', PART_ALLOCATION: 'each member writes and presents one section' } },
};
// Five assessments share the narrow Main-sheet cells, so this sample uses short assessment names (long names make the SO1/SO3 workbooks exceed A10:B10 and block the export, as designed).
const SHORT = { S1: 'Homework 1: AM link noise', S2: 'Simulation 1: FM channel', S3: 'Lab project: SDR link', S4: 'Quiz 1: Modulation', S5: 'Lab report: SDR results' };
const EE351_FIVE_OPTS = Object.fromEntries(Object.entries(EE351_OPTS).map(([k, v]) => [k, Object.assign({}, v, { title: SHORT[k] })]));
const EE351_SETTINGS = { instructor: 'Dr. Mourad Rizk', so_inputs: { SO1: { third_field: 'Many component parts or sub-problems (message source, modulator, channel and receiver).', touched: true }, SO2: { third_field: 'Safety (interference with other radio users); Global (spectrum allocation).', touched: true }, SO3: { third_field: 'Electrical engineering classmates / peers; Faculty / academic reviewers', touched: true } } };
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
  ee351: { opts: EE351_OPTS, keys: ['S1', 'S2', 'S3'], course: 'EE 351', settings: EE351_SETTINGS },
  ee351_five: { opts: EE351_FIVE_OPTS, keys: ['S1', 'S2', 'S3', 'S4', 'S5'], course: 'EE 351', settings: EE351_SETTINGS },
  ee351_single: { opts: EE351_OPTS, keys: ['S1'], course: 'EE 351', settings: EE351_SETTINGS },
  draft: { keys: ['C', 'A'], opts: { C: { leavePlaceholders: true } } }
};

async function main() {
  const [outDir, scenarioName] = process.argv.slice(2);
  const sc = SCENARIOS[scenarioName];
  if (!outDir || !sc) throw new Error('usage: export_package_runner.js <outDir> <' + Object.keys(SCENARIOS).join('|') + '>');
  fs.mkdirSync(outDir, { recursive: true });
  const data = F.loadData(), engine = F.Engine.create(data);
  const state = F.session(data, engine, sc.keys, sc.opts, sc.course);
  const ctx = { data, state, settings: F.settings(sc.settings), manifest: F.manifest, mapping: F.mapping };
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
    const r = F.M.prepareImport(draftText, { data, engine, course_code: sc.course });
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
