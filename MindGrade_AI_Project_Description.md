# MindGrade AI

## Understand the Thinking. Improve the Learning.

**Project category:** Education\
**Core concept:** Multimodal AI-powered assessment, reasoning analysis,
misconception detection, and personalized learning\
**Proposed technology:** React, FastAPI, Gemini API, SQLite/PostgreSQL,
Google Cloud Run\
**Target users:** School students (Classes 5--12), with an initial focus
on mathematics and science

------------------------------------------------------------------------

# 1. Problem Statement

Traditional student assessments often place disproportionate emphasis on
the final answer. In many cases, a student receives a mark for a correct
answer or loses marks for an incorrect one, but receives little insight
into the reasoning that led to that answer.

This creates several problems:

-   **The learning gap remains hidden:** A wrong answer may result from
    a conceptual misunderstanding, a calculation error, an incorrect
    formula, a skipped step, or a simple transcription mistake. A final
    score does not explain which one occurred.
-   **Feedback is often generic:** Students may be told that an answer
    is incorrect without receiving a clear explanation of where their
    approach went wrong.
-   **Individual attention is difficult to scale:** Teachers have
    limited time to inspect every student's working, identify recurring
    misconceptions, and prepare different practice material for each
    learner.
-   **Learning is not always adaptive:** Students who struggle with a
    particular concept may continue receiving questions at the same
    difficulty instead of targeted practice.
-   **Handwritten work is underused:** Students commonly solve
    mathematics and science problems on paper, but many digital
    assessment systems are designed around selected options or typed
    answers.

The central problem MindGrade AI aims to solve is:

> **How can we evaluate a student's understanding from their actual
> working---not just their final answer---and use that evidence to help
> them learn what they are missing?**

# 2. Why This Solution Is Needed

Students learn at different speeds and make different kinds of mistakes.
Two students can submit the same incorrect answer for completely
different reasons. One may understand the concept but make an arithmetic
error; another may not understand the underlying concept at all.

Treating both responses identically misses an important opportunity to
improve learning.

MindGrade AI is designed to make assessment more informative and
actionable. It aims to:

1.  Read a student's handwritten solution using multimodal AI.
2.  examine the sequence of steps rather than only the final result.
3.  Identify the likely source of an error and support the evaluation
    with evidence from the submitted work.
4.  Explain the mistake in student-friendly language.
5.  Recommend a relevant concept explanation or practice question.
6.  Track performance across attempts to identify recurring learning
    gaps.

For India, this approach has potential to make more individualized
practice and feedback accessible to students beyond one-to-one tutoring
environments. It can support learners studying school subjects while
giving teachers an additional way to review student understanding. It is
intended to assist learning, not replace teachers or make high-stakes
academic decisions autonomously.

# 3. Proposed Solution

**MindGrade AI is a multimodal AI assessment and personalized learning
platform that evaluates how students solve problems.**

A student selects a subject, class, topic, difficulty, and assessment
length. The platform generates questions and allows the student to
submit an answer either as text or as an image of handwritten work.

The Gemini API analyzes the submitted work, extracts the visible
reasoning, compares it with the question and an evaluation rubric, and
produces structured feedback. The platform highlights correct and
incorrect steps, explains likely mistakes, evaluates the final answer,
and recommends what the student should practice next.

As the student completes more assessments, MindGrade AI can use their
recorded performance to identify repeated error patterns and recommend
targeted learning activities.

**Core differentiator:** MindGrade AI focuses on the reasoning behind an
answer. It aims to move assessment from *"Is this answer right or
wrong?"* to *"What does this work show about the student's
understanding, and what should they learn next?"*

# 4. Objectives

The main objectives are to:

-   Make handwritten, step-by-step student work usable in digital
    assessments.
-   Evaluate reasoning and intermediate steps, not only final answers.
-   Distinguish, where evidence allows, between conceptual, procedural,
    calculation, and presentation errors.
-   Provide transparent, understandable feedback tied to the student's
    submitted work.
-   Generate targeted practice based on identified learning gaps.
-   Track progress by subject and topic over multiple attempts.
-   Give students a supportive learning experience that encourages
    correction and improvement.
-   Provide teachers with useful assessment summaries while keeping
    human review available.

# 5. Target Users and Use Cases

## 5.1 Primary users: School students (Classes 5--12)

Students can use MindGrade AI to practise a topic, attempt questions,
upload handwritten solutions, understand mistakes, and receive follow-up
exercises.

## 5.2 Teachers

Teachers can use assessment summaries as supplementary information to
understand common class-level difficulties and review individual
submissions. Teacher-facing analytics and class management can be
developed as a later extension.

## 5.3 Parents and learning-support providers

Parents or tutors may use student-authorized progress summaries to
understand which topics need more practice. This is a possible future
use case, subject to appropriate privacy and access controls.

## 5.4 Example use case

A student is practising linear equations. They upload a photograph of
their handwritten solution. The final answer is incorrect. Instead of
returning only "Incorrect," MindGrade AI examines the visible steps and
identifies that the student added a constant when they should have
subtracted it. It explains the correction and offers a similar question
to check whether the student has understood the concept.

# 6. Core Functionalities

## 6.1 Student setup and assessment configuration

The student configures an assessment using options such as:

-   Subject: Mathematics, Science, Physics, Chemistry, or other
    supported subjects.
-   Class or grade: initially Classes 5--12.
-   Topic or chapter: for example, Algebra, Geometry, Fractions,
    Electricity, or Motion.
-   Difficulty: Easy, Medium, or Hard.
-   Number of questions.
-   Assessment mode: practice or test, depending on the supported
    implementation.

The selected configuration is used to generate questions appropriate to
the learner's requested level and topic.

## 6.2 AI question generation

The application sends the assessment configuration to Gemini and
requests questions that match the subject, grade, topic, and difficulty.

Each generated question should include structured information such as:

-   Question text.
-   Subject and topic.
-   Difficulty.
-   Expected answer.
-   Solution or marking guidance for evaluation.
-   Key concepts or skills being assessed.

The expected answer and marking guidance must remain hidden from the
student during an active assessment. They are used by the evaluation
process, not exposed in the student-facing question interface.

Generated questions should be checked for completeness and consistency
before being shown. The platform should avoid relying on hardcoded
sample questions as its primary assessment mechanism.

## 6.3 Handwritten solution upload

Students can submit their work by:

-   Uploading a photograph of a notebook page.
-   Uploading a scanned image of a written solution.
-   Using a typed answer where appropriate.
-   Submitting multiple images for a question that requires more than
    one page, if supported.

The interface should clearly show the uploaded image and allow the
student to confirm that it is readable before submission.

The system should handle common image issues such as rotation, low
resolution, blur, shadows, and cropped content where possible. If the
image is not readable, the system should ask the student to upload a
clearer image instead of inventing an evaluation.

## 6.4 Multimodal handwriting and solution understanding

Gemini's multimodal capabilities are used to interpret the uploaded
image in the context of the question.

The analysis should attempt to identify:

-   Written text and mathematical expressions.
-   The order of the student's solution steps.
-   Intermediate calculations.
-   Formula selection and substitutions.
-   Diagrams, labels, and relevant annotations where supported.
-   The final answer.
-   Unclear or ambiguous portions that require confirmation.

The model should distinguish what it can actually read from what it
cannot confidently interpret. It should not silently fill in missing
handwriting or assume that an unclear symbol has a particular value.

## 6.5 Step-by-step reasoning evaluation

This is the central functionality of MindGrade AI.

The system evaluates the student's visible working against a structured
rubric and the expected solution or marking guidance.

Evaluation dimensions include:

  -----------------------------------------------------------------------
  Dimension                           What is evaluated
  ----------------------------------- -----------------------------------
  Conceptual understanding            Whether the student applies the
                                      relevant concept correctly

  Method selection                    Whether the selected approach is
                                      appropriate

  Step accuracy                       Whether intermediate steps follow
                                      correctly

  Calculation accuracy                Whether arithmetic or algebraic
                                      operations are correct

  Logical consistency                 Whether the conclusion follows from
                                      the preceding work

  Final answer                        Whether the final result is correct
                                      and appropriately expressed
  -----------------------------------------------------------------------

For each identifiable step, the system should return:

-   The step or expression it interpreted.
-   Whether the step appears correct, incorrect, or uncertain.
-   A short explanation.
-   The relevant correction, when applicable.
-   Evidence from the uploaded work that supports the evaluation.

The system should not claim to know a student's internal thought
process. It evaluates the reasoning that is visible in the submitted
solution.

## 6.6 Error and misconception identification

MindGrade AI categorizes observed mistakes where sufficient evidence
exists.

Possible categories include:

-   Conceptual misunderstanding.
-   Incorrect formula or rule.
-   Incorrect operation or sign handling.
-   Calculation or arithmetic error.
-   Incorrect substitution.
-   Missing or skipped reasoning step.
-   Unit or notation error.
-   Incomplete answer.
-   Unreadable or ambiguous submission.

A single mistake should not automatically be treated as proof of a
persistent misconception. The platform should use cautious language,
distinguish a one-time error from a repeated pattern, and gather
evidence across attempts before identifying recurring difficulties.

## 6.7 Structured marks and feedback

The evaluation engine uses a question-specific rubric rather than asking
the model to assign an unexplained score.

The result can include:

-   Marks awarded.
-   Maximum marks.
-   Step-wise marks, where applicable.
-   Correctness of the final answer.
-   Strengths in the student's approach.
-   Errors and their explanations.
-   Areas that need improvement.
-   Confidence or uncertainty notes for ambiguous handwriting.

The scoring method should be consistent with the question's marking
scheme. Where the image is unclear or the evaluation is uncertain, the
platform should flag the response for student clarification or teacher
review rather than presenting an unjustifiably precise score.

## 6.8 Personalized feedback and concept explanation

After evaluation, Gemini generates feedback based on the student's
actual submission.

Feedback should:

-   Explain the first point where the solution goes wrong.
-   Explain why the step is incorrect.
-   Show the appropriate correction.
-   Use language appropriate to the selected grade.
-   Acknowledge correct steps instead of treating the entire answer as
    wrong.
-   Offer a hint or explanation before revealing a complete solution,
    where appropriate.

The goal is to help students understand and correct mistakes rather than
simply provide an answer to copy.

## 6.9 Adaptive practice and follow-up questions

Based on the evaluation, MindGrade AI recommends a suitable next
activity.

Examples:

-   A student struggling with sign changes receives focused
    equation-rearrangement practice.
-   A student using the correct method but making arithmetic mistakes
    receives calculation exercises.
-   A student demonstrating strong understanding receives a more
    challenging question.
-   A student with an unclear submission is asked to upload a clearer
    image before additional practice is recommended.

Follow-up questions should target the identified learning need and
should not simply repeat the same question with different numbers.

## 6.10 Student performance dashboard

The platform can maintain an assessment history and present useful
learning indicators, such as:

-   Previous assessment attempts.
-   Subject-wise performance.
-   Topic-wise scores.
-   Accuracy across attempts.
-   Frequently observed error categories.
-   Topics that may need additional practice.
-   Improvement over time.
-   Recommended next learning activity.

Performance summaries should be based on recorded assessment data. The
application should not display trends or mastery claims when there is
insufficient history to support them.

## 6.11 Assessment history and review

Students should be able to revisit completed assessments and review:

-   The original question.
-   Their submitted answer or image.
-   The evaluation and marks.
-   Step-level feedback.
-   The recommended correction.
-   Any follow-up practice completed.

This creates continuity between assessments and helps students see
whether they are improving.

# 7. End-to-End User Workflow

1.  **Open the platform:** The student enters the learning or assessment
    interface.
2.  **Configure an assessment:** Select subject, grade, topic,
    difficulty, and number of questions.
3.  **Generate questions:** The backend calls Gemini to generate
    questions and corresponding evaluation guidance.
4.  **Attempt a question:** The student solves the problem
    independently.
5.  **Submit the solution:** The student uploads a photograph or enters
    a supported text response.
6.  **Analyze the submission:** Gemini interprets the image and extracts
    the visible solution steps.
7.  **Evaluate the work:** The backend compares the interpreted solution
    with the question and marking rubric.
8.  **Present feedback:** The student receives step-level evaluation,
    marks, explanations, and uncertainty warnings where needed.
9.  **Recommend practice:** The system suggests a relevant explanation
    or follow-up question.
10. **Save progress:** The assessment result is stored and used in the
    student's learning history.
11. **Review improvement:** The student can revisit previous attempts
    and monitor topic-wise progress.

# 8. What Makes MindGrade AI Different?

  -----------------------------------------------------------------------
  Conventional assessment             MindGrade AI's intended approach
  ----------------------------------- -----------------------------------
  Checks the final answer             Examines visible solution steps

  Marks an answer right or wrong      Explains which steps appear correct
                                      or incorrect

  Gives generic feedback              Connects feedback to the submitted
                                      work

  Uses the same practice for everyone Recommends targeted follow-up
                                      practice

  Treats each test independently      Builds an assessment history

  Often expects typed or selected     Supports photographed handwritten
  answers                             solutions
  -----------------------------------------------------------------------

The key innovation is not image upload by itself. It is the combination
of visual understanding, rubric-based step evaluation, evidence-linked
feedback, and adaptive practice.

# 9. Gemini and AI Capabilities

Gemini is central to the proposed solution rather than being used only
to generate generic text.

## 9.1 Multimodal understanding

Gemini receives the student's uploaded solution image along with the
question and relevant context. It interprets handwriting, expressions,
diagrams, and other visible information supported by the model.

## 9.2 Reasoning

Gemini is used to analyze the sequence of visible solution steps,
compare them with the expected method, and explain where the work
diverges from the marking guidance.

## 9.3 Context awareness

The evaluation prompt includes relevant information such as:

-   Subject and grade.
-   Topic and difficulty.
-   Original question.
-   Expected answer.
-   Marking rubric.
-   Student's submitted work.
-   Relevant prior learning observations, where available.

This helps keep the evaluation specific to the actual question and
learner context.

## 9.4 Structured output

The model is instructed to return a predictable structured response,
such as JSON, containing interpreted steps, correctness labels,
feedback, marks, uncertainty, and recommended practice.

The backend validates the response before displaying or saving it.
Invalid or incomplete responses should be handled safely.

## 9.5 Tool use and application orchestration

The backend controls the assessment workflow: generating questions,
accepting uploads, calling Gemini, validating results, storing attempts,
and retrieving learning history. Additional agent or tool-calling
workflows can be introduced when they provide a clear benefit.

# 10. Proposed Technical Architecture

## 10.1 Frontend

**React + Vite**

Responsibilities:

-   Student assessment configuration.
-   Question display.
-   Image upload and preview.
-   Submission status.
-   Step-wise evaluation display.
-   Feedback and practice interface.
-   Student performance dashboard.
-   Assessment history.

## 10.2 Backend

**Python + FastAPI**

Responsibilities:

-   Assessment and question APIs.
-   Input validation.
-   Image upload handling.
-   Gemini API orchestration.
-   Evaluation rubric construction.
-   Structured response validation.
-   Marks calculation and consistency checks.
-   Assessment history and performance APIs.
-   Error handling and request management.

## 10.3 AI layer

**Google Gemini API**

Responsibilities:

-   Generate assessment questions.
-   Interpret handwritten submissions.
-   Analyze visible solution steps.
-   Evaluate work against a rubric.
-   Explain mistakes.
-   Generate targeted practice and learning recommendations.

## 10.4 Data layer

**SQLite for a lightweight prototype, with PostgreSQL as a scalable
option.**

Potential records include:

-   Student profile.
-   Assessment configuration.
-   Generated questions.
-   Evaluation rubric.
-   Submission metadata.
-   Evaluation results.
-   Feedback and recommendations.
-   Assessment history.

Image storage should be handled with an appropriate storage approach and
access controls. Sensitive student data should not be exposed through
public URLs or committed to the source repository.

## 10.5 Deployment

**Google Cloud Run**

The application is packaged into a deployable container and hosted on
Cloud Run. The frontend and backend may be served together or deployed
as separate services depending on the final implementation.

Deployment requirements:

-   Publicly accessible application URL for judging.
-   Gemini API key stored securely as a server-side secret or
    environment configuration.
-   No API keys committed to GitHub or exposed in frontend code.
-   Health-check endpoint and useful error logging.
-   CORS and upload limits configured appropriately.
-   A tested end-to-end assessment flow on the deployed service.

# 11. Data Flow

1.  The student selects assessment parameters in the frontend.
2.  The frontend sends the configuration to FastAPI.
3.  FastAPI requests questions and evaluation guidance from Gemini.
4.  The student submits a handwritten solution image.
5.  FastAPI validates the upload and sends the image, question, and
    relevant context to Gemini.
6.  Gemini returns an interpretation and structured evaluation.
7.  FastAPI validates the response and checks the scoring structure.
8.  The application stores the assessment result.
9.  The frontend displays marks, step-level feedback, and
    recommendations.
10. The student's next practice activity is selected based on the
    available evaluation evidence.

# 12. Evaluation Reliability, Safety, and Privacy

AI-generated evaluations can be wrong, especially when handwriting is
unclear or a question allows multiple valid methods. MindGrade AI should
therefore be designed with the following safeguards:

-   **Evidence-based evaluation:** Feedback should refer to identifiable
    steps in the submitted work.
-   **Uncertainty handling:** Unreadable or ambiguous content should be
    flagged instead of guessed.
-   **Rubric-based scoring:** Marks should be tied to explicit
    question-specific criteria.
-   **Consistent scoring:** The backend should validate marks against
    the maximum marks and the defined rubric.
-   **Alternative methods:** Valid approaches should be accepted when
    they satisfy the question, even if they differ from the reference
    solution.
-   **Human review:** Teacher review should remain available,
    particularly for disputed or uncertain evaluations.
-   **Student privacy:** Collect only necessary information, restrict
    access to student submissions, and define appropriate retention
    practices.
-   **Secure credentials:** Keep Gemini credentials on the backend and
    out of public repositories and browser code.
-   **Responsible feedback:** Use constructive language and avoid
    presenting AI-generated conclusions as definitive judgments about a
    student's ability.

MindGrade AI is intended as a learning-support tool. Its AI-generated
marks and feedback should not be treated as a substitute for formal
teacher assessment without appropriate validation.

# 13. MVP Scope for the Hackathon

The hackathon build window is limited, so the first version should
prioritize a complete, demonstrable user journey over a large feature
list.

## Must-have functionality

1.  Student selects a subject, topic, grade, and difficulty.
2.  Gemini generates a question and evaluation guidance.
3.  Student sees the question and submits a handwritten solution image.
4.  Gemini analyzes the image using its multimodal capabilities.
5.  The application displays interpreted steps and identifies correct,
    incorrect, or uncertain steps.
6.  The application returns rubric-based marks and explanatory feedback.
7.  The application recommends one relevant follow-up question or
    learning activity.
8.  The working application is deployed to Google Cloud Run.

## If time permits

-   Multiple questions in one assessment.
-   Assessment history.
-   Topic-wise performance dashboard.
-   Repeated-mistake summaries across attempts.
-   Additional subjects and grade levels.
-   Teacher review interface.

## Explicitly out of scope for the first prototype

-   A complete learning management system.
-   Live classroom management.
-   High-stakes automated grading.
-   Full curriculum coverage for every Indian education board.
-   Complex multi-agent orchestration without a clear need.
-   Guaranteed handwriting recognition for every language, writing
    style, or image quality.

# 14. Demonstration Scenario

A student selects **Mathematics → Class 8 → Linear Equations → Medium**.

The platform generates:

**Solve: 2x + 5 = 15**

The student uploads a handwritten solution:

1.  2x + 5 = 15
2.  2x = 15 + 5
3.  2x = 20
4.  x = 10

Gemini interprets the written steps and identifies that the student
added 5 instead of subtracting 5 when rearranging the equation.

The platform then:

-   Highlights the first incorrect step.
-   Explains why the operation is incorrect.
-   Shows the appropriate correction.
-   Awards marks according to the configured rubric.
-   Recommends a similar equation focused on rearranging constants.

This demonstrates the central value of MindGrade AI: the student
receives an explanation of the mistake, not just a mark.

# 15. Challenges and Mitigation Plan

  -----------------------------------------------------------------------
  Challenge                           Proposed mitigation
  ----------------------------------- -----------------------------------
  Unclear handwriting                 Ask for a clearer image or student
                                      confirmation

  Complex mathematical notation       Include the original question and
                                      grade-level context in the Gemini
                                      request

  Incorrect AI evaluation             Use explicit rubrics,
                                      evidence-linked feedback, and
                                      backend validation

  Different valid solution methods    Evaluate mathematical validity
                                      rather than matching only one
                                      reference sequence

  Inconsistent marks                  Use a defined marking scheme and
                                      validate score boundaries

  Slow model responses                Limit unnecessary calls, optimize
                                      image size, and show submission
                                      progress

  Patchy metro connectivity           Prepare dependencies and deployment
                                      beforehand; use a tested fallback
                                      plan

  Deployment failures                 Test Cloud Run deployment and
                                      environment configuration before
                                      hackathon day
  -----------------------------------------------------------------------

# 16. Expected Impact

MindGrade AI aims to make assessment more useful by turning student
submissions into actionable learning feedback.

Potential benefits include:

-   Helping students understand why an answer is incorrect.
-   Encouraging students to show and review their working.
-   Making targeted practice easier to access.
-   Helping teachers identify patterns in student errors.
-   Supporting more personalized learning outside one-to-one tutoring
    sessions.
-   Encouraging a shift from answer-focused assessment toward
    understanding-focused learning.

These are intended outcomes and should be validated through testing with
real students and teachers.

# 17. Future Scope

## 17.1 Multilingual learning support

Provide explanations and feedback in Indian languages such as Hindi and
Marathi, while preserving mathematical notation and subject terminology.

## 17.2 Teacher dashboard

Allow teachers to create assessments, review student submissions,
inspect AI feedback, override incorrect evaluations, and identify common
class-level learning gaps.

## 17.3 More subjects and response types

Expand from mathematics to science, physics, chemistry, and other
subjects. Support diagrams, labelled illustrations, short written
explanations, and longer multi-page answers where reliable evaluation is
possible.

## 17.4 Long-term misconception tracking

Build a learner profile from repeated assessment evidence to identify
recurring error patterns and measure improvement over time.

## 17.5 Adaptive learning paths

Recommend a sequence of explanations and practice questions based on
demonstrated understanding, rather than simply increasing question
difficulty.

## 17.6 Classroom pilots and validation

Test the platform with students and teachers across different grade
levels. Compare AI feedback with teacher evaluations, measure agreement
and identify cases requiring human review.

# 18. Success Metrics

The platform should be evaluated using measurable outcomes rather than
feature count alone.

Potential metrics include:

-   Agreement between AI-generated evaluation and teacher-assigned
    marks.
-   Accuracy of identifying the first incorrect step.
-   Reliability of handwriting interpretation on supported submissions.
-   Percentage of evaluations correctly flagged when the image is
    unclear.
-   Quality and relevance of recommended follow-up questions.
-   Student improvement on repeated questions targeting the same
    concept.
-   Average time required to generate an evaluation.
-   Student and teacher feedback on the usefulness of explanations.

Any numerical accuracy or learning-improvement claims should be
published only after testing on a representative dataset and documenting
the evaluation method.

# 19. Conclusion

MindGrade AI reimagines digital assessment by focusing on the process
behind a student's answer.

By combining Gemini's multimodal understanding with structured reasoning
evaluation, rubric-based scoring, misconception identification, and
personalized practice, the platform aims to make feedback more
meaningful and learning more adaptive.

**The goal is simple: Don't just tell students whether they are right or
wrong. Help them understand how to get better.**

------------------------------------------------------------------------

# 20. Hackathon Submission Details

**Project title:** MindGrade AI\
**Subtitle:** Understand the Thinking. Improve the Learning.\
**Challenge theme:** Education

**Live Google Cloud Run URL:** \[Add deployed public URL\]

**Public source repository:** \[Add public GitHub repository URL\]

**Video demo (1--2 minutes):** \[Add publicly accessible Google Drive
video link\]

**Development tool:** \[Google AI Studio / Antigravity --- specify what
was actually used\]

**Gemini model and capabilities:** \[Add the exact model and
capabilities actually used\]

**Deployment:** Google Cloud Run

> **Submission accuracy note:** This document describes the proposed
> product and its intended functionality. Before using it as a final
> hackathon report, update the technology, implementation, challenges,
> accomplishments, metrics, and links to reflect only what was actually
> built and tested. Do not claim a feature, model capability, result, or
> deployment that has not been verified.
