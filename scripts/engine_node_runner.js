'use strict';
// Reads a JSON array of design requests, runs the browser engine in Node against the repository data files,
// and prints the JSON array of results. Used by test_assessment_engine_equivalence.py.
const fs = require('fs');
const path = require('path');
const AssessmentEngine = require('../assets/assessment-engine.js');
const root = path.resolve(__dirname, '..');
const load = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
const engine = AssessmentEngine.create({
  curriculum: load('ee_curriculum.json'), rubrics: load('ee-qac-rubrics.json'), rules: load('ee-assessment-design-rules.json'),
  bank: load('ee-technical-component-bank.json'), profiles: load('ee-clo-semantic-profiles.json'), assessment: load('ee-assessment.json'),
  alignment: load('ee_alignment_evidence.json'), standards: load('ee-standards.json'), designContext: load('ee-design-context.json')
});
const requests = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
process.stdout.write(JSON.stringify(requests.map(r => engine.design(r))));
