"""Authored PI / method assessment-design rules (CIP instructional guidance).

These are CIP's own design rules, kept apart from the official QAC rubric text. Each component is
derived from what a QAC rubric criterion requires as evidence and is traced to that criterion
(`criterion_id`) by the generator, which also attaches the rubric cells it rests on.

Template slots (filled by the engine, never invented):
  {work}  - the assessed work the component applies to (e.g. "the work for Task 1 and Task 2")
Instructor placeholders use the form [[ID: description]] and are collected in `instructor_inputs`.
"""

# Method-family groups. Families are the `artifact_family` ids already used in ee_alignment_evidence.json.
FAMILY_GROUPS = {
    'project': {
        'families': ['design_project'],
        'classifications': ['Individual', 'Group'],
        'structure': 'Multi-part project brief producing a report and artefacts; each criterion-level component is a required section or deliverable with its own evidence.',
    },
    'document': {
        'families': ['simulation_assignment', 'homework', 'lab_report', 'written_report'],
        'classifications': ['Individual', 'Group'],
        'structure': 'Assignment or report with numbered parts; each criterion-level component is a numbered part whose answer or section is separately inspectable.',
    },
    'exam': {
        'families': ['exam_item'],
        'classifications': ['Individual'],
        'structure': 'Structured written item with labelled sub-parts, scored per sub-part; open-ended wording is needed to reach the evidence the criterion requires.',
    },
}

# Individual / Group provisions that apply to every rule (CIP guidance; QAC scoring rules are not changed).
CLASSIFICATION_POLICY = {
    'Individual': {
        'evidence_expectation': 'Each student submits their own work; the evidence for every criterion is produced and explained by that student.',
        'qac_checklist_use': 'Apply the QAC checklist questions to the student\'s own submission; where the rubric offers individual-verification questions, use them as the student-specific questions. (How QAC intends the Team checklist to apply to a wholly individual assessment is not stated; see QAC-08.)',
    },
    'Group': {
        'collaboration': 'The team produces one shared deliverable. Each member is assigned an identified part; the instructor states how the parts are integrated. A contribution record is optional.',
        'individual_contribution': 'A shared group mark does not establish an individual student\'s PI attainment. Each student therefore also provides individual evidence for every selected rubric criterion (see the individual explanation); one activity may support several criteria.',
        'qac_checklist_use': 'Team-evidence checklist questions apply to the shared deliverable; individual-verification checklist questions apply to each student separately. No QAC scoring rule is added here.',
    },
}

# Each rule: one PI, the QAC criteria it covers, the method-family groups it supports.
# component = (suffix, criterion_suffix, statement, expected_evidence)
# verification = (criterion_suffix, individual prompt)
RULES = [
    {
        'pi': 'PI11', 'groups': ['project', 'document', 'exam'],
        'preconditions': [('complex_problem', 'The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].')],
        'observable_actions': ['States the key requirements of the problem', 'Names the interacting variables', 'Identifies the technical issues that make the problem demanding', 'Explains why these matter to the solution'],
        'components': [
            ('a', 'C1', 'For the problem defined in {work}, list the key requirements, the interacting variables and the technical issues the solution must address.', 'Labelled list or table of requirements, variables and technical issues tied to the stated problem.'),
            ('b', 'C1', 'Explain why the identified items are significant to {work} and how the important variables or issues interact.', 'Explanation naming the important interactions and their effect on the solution.'),
        ],
        'exam_components': [
            ('a', 'C1', 'Given the scenario for {work}, identify the key requirements, the interacting variables and the relevant technical issues, and explain the significance of one interaction between variables.', 'Written answer with labelled requirements, variables and issues plus one explained interaction.'),
        ],
        'verification': [('C1', 'Identify one important interaction between variables and one key technical issue in {work} and explain their significance.')],
        'themes': {'stakeholders': False, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI12', 'groups': ['project', 'document', 'exam'],
        'preconditions': [('complex_problem', 'The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].')],
        'observable_actions': ['Writes down assumptions and parameters', 'States the governing relationships', 'Builds an engineering or mathematical model from them', 'Justifies key modelling choices'],
        'components': [
            ('a', 'C1', 'Formulate an engineering or mathematical model for {work}: state the assumptions, the parameters and the governing relationships on which it rests.', 'Model description with assumptions, parameters and governing relationships stated explicitly.'),
            ('b', 'C1', 'Justify the key modelling choices made in {work} and state what behaviour of the problem the model does and does not represent.', 'Justification of key modelling choices and a statement of model scope.', 'optional_guidance', ['above_descriptor']),
        ],
        'exam_components': [
            ('a', 'C1', 'For the scenario in {work}, formulate an appropriate model: state the assumptions, parameters and governing relationships, and explain why one assumption or relationship is appropriate.', 'Written model formulation with one explained assumption or relationship.'),
        ],
        'verification': [('C1', 'Explain one important assumption, parameter or governing relationship in the model for {work} and why it is appropriate.')],
        'themes': {'stakeholders': False, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI13', 'groups': ['project', 'document', 'exam'],
        'preconditions': [('complex_problem', 'The problem set by the instructor must be a complex engineering problem. List the complex-problem characteristics it involves: [[COMPLEX_CHARACTERISTICS: characteristics that apply, as used on the QAC Main sheet]].')],
        'observable_actions': ['Selects an analytical, computational or experimental method', 'Applies engineering, science and mathematics principles with the method', 'Obtains a solution and checks it', 'Interprets the solution'],
        'components': [
            ('a', 'C1', 'Solve the problem formulated for {work}: name the engineering, science and mathematics principles applied and the analytical, computational or experimental method used, and show the working or procedure.', 'Worked solution or recorded procedure with the principles and method named.'),
            ('b', 'C1', 'Interpret the solution obtained for {work}: explain what it means for the problem and how its correctness and completeness were judged.', 'Interpretation of the result and the stated basis for judging it correct and complete.', 'optional_guidance', ['above_descriptor']),
        ],
        'exam_components': [
            ('a', 'C1', 'Solve the problem posed in {work}: state the principles and method you apply, show the working, and interpret the result.', 'Written solution with principles, working and interpretation.'),
        ],
        'verification': [('C1', 'Explain the method used to solve the problem in {work}, why it was appropriate, and one important step in obtaining the solution.')],
        'themes': {'stakeholders': False, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI21', 'groups': ['project', 'document'],
        'preconditions': [('design_task', 'The task must be a design task with stated needs. State them: [[NEEDS: the needs or requirements the design must meet]].')],
        'observable_actions': ['Defines the problem, needs, requirements and stakeholders', 'Produces a design', 'Compares alternatives', 'Applies engineering, science and mathematics', 'Analyses and integrates', 'Evaluates against requirements', 'Identifies risks and trade-offs', 'Iterates on the design'],
        'components': [
            ('1', 'C1', 'Define the problem addressed in {work}: state the need, the requirements (measurable where possible) and the relevant stakeholders.', 'Problem definition with needs, requirements and stakeholders.'),
            ('2', 'C2', 'Produce the design for {work}: describe the system, component or process and show how its parts address the stated requirements.', 'Design description or drawings mapped to the requirements.'),
            ('3', 'C3', 'Develop feasible alternatives for {work}, compare them, and justify the one selected.', 'Alternatives, a comparison and a justified selection.'),
            ('4', 'C4', 'Identify the engineering, science and mathematics principles used in {work} and show where their results support a specific design decision.', 'Named principles with calculations or results linked to design decisions.'),
            ('5', 'C5', 'Analyse the design in {work} and show how its main elements work together as a system.', 'Analysis results and an integration description (for example interfaces or interactions between parts).'),
            ('6', 'C6', 'Evaluate the design in {work} against each stated requirement and report the results, including any limitation or unmet requirement.', 'Requirement-by-requirement evaluation with results and limitations.'),
            ('7', 'C7', 'Identify the relevant risks in {work} and explain the important trade-offs and how they influenced design decisions.', 'Risk list and explained trade-offs linked to decisions.'),
            ('8', 'C8', 'Record the design changes made in {work} as a result of evaluation, testing or feedback, and justify them.', 'Documented iteration: the change, the trigger and the justification.'),
        ],
        'verification': [
            ('C1', 'Explain the main problem in {work} and identify one key requirement that influenced the design.'),
            ('C2', 'Explain one important design decision in {work} and why it was selected.'),
            ('C3', 'Identify one alternative considered for {work} and explain why it was not selected.'),
            ('C4', 'Explain one principle used in the design for {work} and how it supported a design decision.'),
            ('C5', 'Explain how one part of the design for {work} interacts with or affects another part.'),
            ('C6', 'Identify one requirement and explain how the design for {work} was evaluated against it.'),
            ('C7', 'Identify one risk or trade-off in {work} and explain how it affected the design.'),
            ('C8', 'Describe one change made to the design for {work} and explain why it was made.'),
        ],
        'themes': {'stakeholders': True, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI22', 'groups': ['project', 'document'],
        'preconditions': [('design_task', 'The task must be a design task. State the design factors the students are expected to be able to address: [[DESIGN_FACTORS: factors actually relevant to this design]].')],
        'observable_actions': ['Identifies which of public health, safety, welfare, global, cultural, social, environmental and economic factors are relevant', 'Explains how they influence design decisions'],
        'components': [
            ('a', 'C1', 'Identify which design factors (public health, safety, welfare, global, cultural, social, environmental, economic) are relevant to {work} and why.', 'List of relevant factors with a reason for each.'),
            ('b', 'C1', 'Explain how the relevant factors influenced design decisions in {work}.', 'Explanation linking each relevant factor to a named design decision.'),
        ],
        'verification': [('C1', 'Identify one relevant factor considered in {work} and explain how it influenced a design decision.')],
        'themes': {'stakeholders': True, 'design_dimensions': ['Public Health', 'Safety', 'Welfare', 'Global', 'Cultural', 'Social', 'Environmental', 'Economic'], 'ethical_codes': False},
    },
    {
        'pi': 'PI23', 'groups': ['project', 'document'],
        'preconditions': [('design_task', 'The task must be a design task with realistic constraints. State them or the area to draw them from: [[CONSTRAINTS: constraints the students must consider]].')],
        'observable_actions': ['Identifies multiple realistic constraints', 'Quantifies them where appropriate', 'Explains their impact on design decisions and trade-offs'],
        'components': [
            ('a', 'C1', 'Identify the realistic constraints that apply to {work} and, where appropriate, quantify them.', 'Constraint list with quantified values where appropriate.'),
            ('b', 'C1', 'Justify why each identified constraint is relevant to {work} and explain how each affected design decisions or trade-offs.', 'Justification per constraint and its effect on named decisions.'),
        ],
        'verification': [('C1', 'Identify one important constraint in {work} and explain how it affected a specific design decision.')],
        'themes': {'stakeholders': False, 'design_dimensions': ['Economic', 'Safety', 'Global', 'Environmental', 'Social'], 'ethical_codes': False},
    },
    {
        'pi': 'PI24', 'groups': ['project', 'document'],
        'preconditions': [('standards_task', 'The task must make relevant standards or codes available to identify. State which, or the area to select from: [[STANDARDS: standard(s)/code(s) the students should identify]].')],
        'observable_actions': ['Identifies relevant standards or codes', 'Applies them to guide design decisions or parameters'],
        'components': [
            ('a', 'C1', 'Identify the standards or codes relevant to {work} and state what each requires of the design.', 'Named standards/codes with the relevant requirement stated.'),
            ('b', 'C1', 'Show how the identified standards or codes guided design decisions or parameters in {work}.', 'Traceable link from a standard/code to a design parameter or decision.'),
        ],
        'verification': [('C1', 'Identify one standard or code used in {work} and explain how it affected a specific design decision or parameter.')],
        'themes': {'stakeholders': False, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI31', 'groups': ['project', 'document'],
        'preconditions': [('communication_task', 'The task must require a communication product. State it: [[COMMUNICATION_PRODUCT: report, presentation, poster or other]].')],
        'observable_actions': ['Includes the essential engineering information', 'Explains key concepts and results with sufficient technical detail', 'Supports conclusions with evidence'],
        'components': [
            ('a', 'C1', 'In the communication product for {work}, include the essential engineering information (problem, method, key results and conclusions) with appropriate technical content and terminology.', 'Communication product containing the essential information with appropriate technical content.'),
            ('b', 'C1', 'Explain the key concepts and results in {work} with sufficient technical detail and support each conclusion with evidence from the work.', 'Explanations and evidence-linked conclusions.'),
        ],
        'verification': [('C1', 'Explain your assigned technical content in {work} and answer related technical questions.')],
        'themes': {'stakeholders': True, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI32', 'groups': ['project', 'document'],
        'preconditions': [('communication_task', 'The task must require a communication product. State it: [[COMMUNICATION_PRODUCT: report, presentation, poster or other]].')],
        'observable_actions': ['Chooses suitable communication forms', 'Uses engineering representations (figures, schematics, tables, plots, diagrams)', 'Makes them readable and explains them'],
        'components': [
            ('a', 'C1', 'Present the information in {work} using suitable communication forms and engineering representations (for example schematics, block diagrams, plots, tables), each readable and referenced in the text.', 'Representations that are readable, labelled (axes, units, legends, captions where needed) and referenced.'),
            ('b', 'C1', 'Explain what each key representation in {work} shows and why it was chosen for the information it conveys.', 'Explanations that tie each representation to the information it conveys.'),
        ],
        'verification': [('C1', 'Explain a representation used in your assigned part of {work} and why it is appropriate for the information presented.')],
        'themes': {'stakeholders': False, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI33', 'groups': ['project', 'document'],
        'preconditions': [('audience', 'The task must specify the audience: [[AUDIENCE: who the communication is for]].')],
        'observable_actions': ['Identifies the intended audience', 'Adapts terminology and technical depth', 'Explains unfamiliar concepts', 'Chooses suitable examples and visuals'],
        'components': [
            ('a', 'C1', 'State the intended audience for the communication in {work} and adapt the terminology and technical depth to it.', 'Stated audience and a communication product whose terminology and depth fit it.'),
            ('b', 'C1', 'Explain the concepts in {work} that are unfamiliar to this audience, using examples or visuals suited to it.', 'Audience-suited explanations, examples or visuals.'),
        ],
        'verification': [('C1', 'Explain your assigned part of {work} at a level suitable for the specified audience and explain any unfamiliar technical terms.')],
        'themes': {'stakeholders': True, 'design_dimensions': [], 'ethical_codes': False},
    },
    {
        'pi': 'PI41', 'groups': ['project', 'document', 'exam'],
        'preconditions': [('ethics_situation', 'The task must contain an engineering situation with an ethical or professional dimension. Describe it: [[ETHICAL_SITUATION: situation or decision]].')],
        'observable_actions': ['Identifies ethical and professional responsibilities in the situation', 'Connects them to an engineering decision, action or consequence'],
        'components': [
            ('a', 'C1', 'Identify the ethical and professional responsibilities that apply in the engineering situation of {work}.', 'Named responsibilities with a reason each applies.'),
            ('b', 'C1', 'Explain how the identified responsibilities relate to engineering decisions, actions or consequences in {work}.', 'Explanation linking a responsibility to a decision, action or consequence.'),
        ],
        'exam_components': [
            ('a', 'C1', 'For the situation in {work}, identify the relevant ethical or professional responsibility and explain how it relates to an engineering decision, action or consequence.', 'Written answer naming the responsibility and linking it to a decision, action or consequence.'),
        ],
        'verification': [('C1', 'Identify one ethical or professional responsibility in {work} and explain how it relates to an engineering decision.')],
        'themes': {'stakeholders': True, 'design_dimensions': [], 'ethical_codes': True},
    },
    {
        'pi': 'PI42', 'groups': ['project', 'document', 'exam'],
        'preconditions': [('impact_situation', 'The task must involve an engineering solution whose impacts can be judged. Describe it: [[IMPACT_SITUATION: solution and the contexts (global, societal, economic, environmental) that apply]].')],
        'observable_actions': ['Identifies the applicable global, societal, economic and environmental impacts', 'Analyses their significance', 'Makes a justified engineering judgment'],
        'components': [
            ('a', 'C1', 'Identify the applicable global, societal, economic and/or environmental impacts of the solution in {work}.', 'Impact list for each applicable context.'),
            ('b', 'C1', 'Analyse the significance of the main impacts in {work} and make a justified engineering judgment, decision or recommendation based on them.', 'Analysis of impacts and a justified judgment that uses them.'),
        ],
        'exam_components': [
            ('a', 'C1', 'For the solution in {work}, identify the relevant impacts in the applicable global, societal, economic and environmental contexts and use them to justify an engineering judgment or decision.', 'Written answer with identified impacts and a justified judgment.'),
        ],
        'verification': [('C1', 'Identify one relevant impact of {work} and explain how it influenced an engineering judgment or decision.')],
        'themes': {'stakeholders': True, 'design_dimensions': ['Global', 'Social', 'Economic', 'Environmental'], 'ethical_codes': False},
    },
]


# Individual-evidence mechanisms for Group assessments (CIP guidance; QAC scoring rules are not changed).
# An activity is a short structured walkthrough that supports several QAC criteria at once; each segment is
# included only when its criterion is among the selected criteria, and keeps its criterion id for traceability.
INDIVIDUAL_ACTIVITIES = [
    {'id': 'decision', 'title': 'Walkthrough of a key decision',
     'base': 'Walk through one important decision in {work}: what it was and why it was chosen',
     'segments': [('PI21.C1', 'the requirement behind it'), ('PI21.C3', 'the alternative you rejected and why'),
                  ('PI21.C4', 'the principle or analysis that supported it'), ('PI22.C1', 'a design factor that influenced it'),
                  ('PI23.C1', 'a constraint that affected it'), ('PI24.C1', 'a standard or code that guided it')],
     'base_criterion': 'PI21.C2'},
    {'id': 'evaluation', 'title': 'Walkthrough of checking and improvement',
     'base': 'Describe how {work} was checked and improved',
     'segments': [('PI21.C5', 'how one part of the design affects another'), ('PI21.C6', 'one requirement and how the design was evaluated against it'),
                  ('PI21.C7', 'one risk or trade-off and its effect on the design'), ('PI21.C8', 'one change made and why')],
     'base_criterion': None},
    {'id': 'analysis', 'title': 'Walkthrough of the problem analysis',
     'base': 'Walk through how you analysed the problem in {work}',
     'segments': [('PI11.C1', 'an important interaction between variables and one key technical issue, and why they matter'),
                  ('PI12.C1', 'one assumption or governing relationship in your model and why it is appropriate'),
                  ('PI13.C1', 'the method used to solve the problem and one important step in it')],
     'base_criterion': None},
    {'id': 'communication', 'title': 'Explanation of the assigned part',
     'base': 'Explain your assigned part of {work}',
     'segments': [('PI31.C1', 'the technical content you were responsible for, and answer related technical questions'),
                  ('PI32.C1', 'one representation you used and why it suits the information'),
                  ('PI33.C1', 'at a level suited to the stated audience, explaining any unfamiliar terms')],
     'base_criterion': None},
    {'id': 'responsibility', 'title': 'Reflection on responsibility and impact',
     'base': 'Reflect on {work}',
     'segments': [('PI41.C1', 'one ethical or professional responsibility and how it relates to a decision'),
                  ('PI42.C1', 'one global, societal, economic or environmental impact and how it influenced a judgment')],
     'base_criterion': None},
]

INDIVIDUAL_MECHANISMS = [
    {'id': 'individual_explanation', 'title': 'Individual explanation (written, or oral at the instructor\'s choice)', 'recommended': True,
     'evidence_value': 'direct',
     'description': 'Each student answers the short walkthrough activities listed for the selected criteria, in their own words.',
     'limitation': 'Needs the instructor to choose written or oral delivery and a time allowance.'},
    {'id': 'individually_evaluated_section', 'title': 'Individually evaluated section of the team report', 'recommended': False,
     'evidence_value': 'direct for the criteria evidenced in the assigned section',
     'description': 'Each student is assigned a section of the shared deliverable that is evaluated for that student alone.',
     'limitation': 'Every selected criterion must appear in at least one assigned section; sections must be of comparable demand.'},
    {'id': 'individual_demonstration', 'title': 'Individual demonstration with questions', 'recommended': False,
     'evidence_value': 'direct',
     'description': 'Each student demonstrates their part and answers questions on it.',
     'limitation': 'Requires scheduled time per student.'},
    {'id': 'contribution_record', 'title': 'Contribution record (optional)', 'recommended': False, 'optional': True,
     'evidence_value': 'attribution only',
     'description': 'An optional record of who produced which part, kept with the shared deliverable.',
     'limitation': 'Shows who did what but does not by itself show that a student attained a criterion.'},
]
