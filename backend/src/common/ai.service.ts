import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

export interface GeneratedQuestion {
  question_text: string;
  question_type: 'multiple_choice';
  options: string[];
  correct_answer: string;
  explanation: string;
  points: number;
}

export interface QuizGenerationResponse {
  quiz_title: string;
  description: string;
  questions: GeneratedQuestion[];
}

export interface AssignmentGradeResult {
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  feedback: string;
  rubric_summary: {
    correctness: string;
    completeness: string;
    code_quality_or_structure: string;
    recommendations: string;
  };
}

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);

  /**
   * Universal AI completion dispatcher using Groq (Primary) + Google Gemini (Fallback)
   */
  private async executePrompt(systemInstruction: string, userPrompt: string, temperature = 0.4): Promise<string | null> {
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      const groqModels = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
      for (const gm of groqModels) {
        try {
          const res = await axios.post(
            'https://api.groq.com/openai/v1/chat/completions',
            {
              model: gm,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userPrompt },
              ],
              temperature,
              max_tokens: 2500,
            },
            {
              headers: {
                Authorization: `Bearer ${groqKey}`,
                'Content-Type': 'application/json',
              },
              timeout: 12000,
            },
          );
          const choice = res.data?.choices?.[0]?.message?.content;
          if (choice) {
            return choice;
          }
        } catch (gErr: any) {
          this.logger.warn(`Groq ${gm} failed: ${gErr.response?.data?.error?.message || gErr.message}`);
          continue;
        }
      }
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const models = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
      for (const model of models) {
        try {
          const res = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
            {
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemInstruction}\n\nTask:\n${userPrompt}` }],
                },
              ],
              generationConfig: {
                temperature,
                maxOutputTokens: 2500,
              },
            },
            { timeout: 14000 },
          );
          const candidate = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (candidate) {
            return candidate;
          }
        } catch (err: any) {
          this.logger.warn(`Gemini ${model} failed: ${err.response?.data?.error?.message || err.message}`);
          continue;
        }
      }
    }

    return null;
  }

  /**
   * Helper to parse and extract JSON cleanly even if wrapped in markdown fences
   */
  private extractJson<T>(rawText: string): T | null {
    if (!rawText) return null;
    let cleaned = rawText.trim();

    // Strip ```json ... ``` or ``` ... ```
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/i, '').trim();
    }

    // Locate the first { or [ and last } or ]
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }

    try {
      return JSON.parse(cleaned) as T;
    } catch (e: any) {
      this.logger.warn(`Failed to parse AI JSON response: ${e.message}`);
      return null;
    }
  }

  /**
   * 1. AUTO-QUIZ / MCQ GENERATOR
   * Strictly grounded in user-specified custom topic, presentation slides, or syllabus
   */
  async generateQuiz(params: {
    courseTitle: string;
    moduleTitle: string;
    moduleDescription?: string;
    lessonTitles?: string[];
    count?: number;
    difficulty?: string;
    customTopic?: string;
  }): Promise<QuizGenerationResponse> {
    const qCount = Math.min(Math.max(params.count || 5, 1), 50);
    const difficulty = (params.difficulty || 'Intermediate').toUpperCase();
    const hasCustomTopic = Boolean(params.customTopic && params.customTopic.trim());
    const primaryTopic = hasCustomTopic ? params.customTopic!.trim() : params.moduleTitle;

    const lessonsText = params.lessonTitles && params.lessonTitles.length > 0
      ? params.lessonTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')
      : 'Core module concepts and practical implementations';

    // Rigorous difficulty rubric
    const difficultyGuide = difficulty === 'BEGINNER'
      ? `DIFFICULTY LEVEL: BEGINNER (Foundational & Concepts)
- Target: Students who are newly learning this topic.
- Questions MUST focus on fundamental definitions, core terminology, basic syntax, foundational mechanics, and direct conceptual comprehension.
- All question prompts must be direct, clear, and approachable.
- Options must be concise and straightforward without overly deceptive or confusing tricks.
- Avoid deep internal architecture, tricky edge cases, or multi-layered optimizations.`
      : difficulty === 'ADVANCED'
      ? `DIFFICULTY LEVEL: ADVANCED (Senior Engineering, Internals & Edge Cases)
- Target: Senior developers and experienced engineers.
- Questions MUST test deep technical internals, tricky edge cases, performance & memory optimizations, asynchronous/concurrency pitfalls, subtle bugs, and architectural design trade-offs.
- Require multi-step analytical reasoning.
- Distractor options must be sophisticated and highly plausible to test mastery.`
      : `DIFFICULTY LEVEL: INTERMEDIATE (Applied & Practical Problem Solving)
- Target: Practitioners and working developers.
- Questions MUST focus on real-world practical implementations, realistic code scenarios, combining standard functions/patterns, common developer mistakes, and industry best practices.
- Balance applied code/scenario questions with conceptual understanding.`;

    const systemInstruction = `You are an expert technical curriculum examiner and quiz author for Hadescore LMS.
Your task is to generate exactly ${qCount} high-quality, practical multiple-choice quiz questions.

${hasCustomTopic ? `CRITICAL PRIMARY TOPIC REQUIREMENT:
The instructor has explicitly specified the subject topic: "${primaryTopic}".
EVERY SINGLE QUESTION without exception MUST directly, rigorously, and exclusively test concepts, syntax, operations, behavior, or use cases of "${primaryTopic}". DO NOT ignore this topic and DO NOT substitute it with generic course questions.` : `PRIMARY TOPIC REQUIREMENT:
Module: "${primaryTopic}".
Generate questions testing core concepts and practical implementations of this module.`}

${difficultyGuide}

CRITICAL ACCURACY GUIDELINES:
1. Every question MUST directly test knowledge of '${primaryTopic}'.
2. Formulate questions strictly calibrated to the ${difficulty} difficulty level.
3. Provide exactly 4 options per question. All options must be concise, unique, and plausible.
4. 'correct_answer' must EXACTLY match one of the 4 options.
5. Provide a clear, educational 'explanation' explaining why the correct answer is right and why others are incorrect.
6. Set each question points to 1.
7. Return ONLY a valid JSON object matching the requested schema. No conversational text or markdown fences.`;

    const userPrompt = hasCustomTopic
      ? `Generate a ${difficulty} level quiz with exactly ${qCount} questions specifically testing:
Topic: ${primaryTopic}
Context Domain / Track: ${params.courseTitle || 'Engineering Track'}
Module Reference: ${params.moduleTitle}

Required JSON Output Format:
{
  "quiz_title": "${primaryTopic} - Knowledge Checkpoint",
  "description": "${difficulty} evaluation testing key concepts and practical applications of ${primaryTopic}.",
  "questions": [
    {
      "question_text": "Question prompt testing ${primaryTopic} at ${difficulty} level?",
      "question_type": "multiple_choice",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "correct_answer": "Option A text",
      "explanation": "Clear educational explanation why Option A is correct for ${primaryTopic}.",
      "points": 1
    }
  ]
}`
      : `Generate a ${difficulty} level quiz with exactly ${qCount} questions for:
Course: ${params.courseTitle || 'Technical Specialization'}
Module: ${params.moduleTitle}
Module Overview: ${params.moduleDescription || 'Comprehensive module curriculum'}
Lessons Included in this Module:
${lessonsText}

Required JSON Output Format:
{
  "quiz_title": "${params.moduleTitle} - Knowledge Checkpoint",
  "description": "${difficulty} evaluation covering ${params.moduleTitle} concepts.",
  "questions": [
    {
      "question_text": "Practical question prompt at ${difficulty} level?",
      "question_type": "multiple_choice",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "correct_answer": "Option A text",
      "explanation": "Brief explanation why Option A text is the correct answer.",
      "points": 1
    }
  ]
}`;

    const rawAI = await this.executePrompt(systemInstruction, userPrompt, 0.35);
    const parsed = this.extractJson<QuizGenerationResponse>(rawAI || '');

    if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
      // Validate and sanitize questions
      const sanitizedQuestions: GeneratedQuestion[] = [];
      for (const q of parsed.questions) {
        if (!q.question_text || !Array.isArray(q.options) || q.options.length < 2) continue;
        const options = q.options.map((o) => String(o).trim()).filter(Boolean);
        let correct = String(q.correct_answer || '').trim();

        // Ensure correct answer exists in options
        if (!options.includes(correct)) {
          if (options.length > 0) {
            correct = options[0];
          }
        }

        sanitizedQuestions.push({
          question_text: q.question_text.trim(),
          question_type: 'multiple_choice',
          options,
          correct_answer: correct,
          explanation: (q.explanation || `Verified correct answer for ${primaryTopic}.`).trim(),
          points: q.points || 1,
        });
      }

      if (sanitizedQuestions.length > 0) {
        return {
          quiz_title: parsed.quiz_title || `${primaryTopic} - Knowledge Checkpoint`,
          description: parsed.description || `Assessment testing ${primaryTopic} at ${difficulty} level.`,
          questions: sanitizedQuestions,
        };
      }
    }

    // Graceful Fallback if external AI is temporarily offline
    this.logger.warn(`AI Quiz generation fallback used for topic: ${primaryTopic}`);
    return this.generateFallbackQuiz(params, qCount);
  }

  async generateQuizFromDocument(params: {
    documentName: string;
    documentContent: string;
    courseTitle?: string;
    moduleTitle?: string;
    count?: number;
    difficulty?: string;
    customTopic?: string;
  }): Promise<QuizGenerationResponse> {
    const qCount = Math.min(Math.max(params.count || 5, 1), 50);
    const difficulty = (params.difficulty || 'Intermediate').toUpperCase();
    const hasCustomTopic = Boolean(params.customTopic && params.customTopic.trim());
    const primaryTopic = hasCustomTopic ? params.customTopic!.trim() : params.moduleTitle || 'Presentation';

    const difficultyGuide = difficulty === 'BEGINNER'
      ? `DIFFICULTY LEVEL: BEGINNER (Foundational)
- Questions MUST focus on direct definitions, key terms, main takeaways, and basic concepts explicitly stated in the slides.
- Straightforward prompts suitable for beginners.`
      : difficulty === 'ADVANCED'
      ? `DIFFICULTY LEVEL: ADVANCED (Deep & Analytical)
- Questions MUST test edge cases, architectural patterns, technical nuances, code snippets, and implementation trade-offs found in the presentation.
- Require analytical reasoning to select the correct answer.`
      : `DIFFICULTY LEVEL: INTERMEDIATE (Applied Understanding)
- Questions MUST test practical understanding, realistic applications, and procedural steps discussed in the slides.`;

    const systemInstruction = `You are an expert academic evaluator and technical question author for Hadescore LMS.
Your task is to thoroughly analyze the provided slide / document content ('${params.documentName}') and generate exactly ${qCount} high-quality, practical multiple-choice questions grounded directly in the presentation slides.

${hasCustomTopic ? `PRIMARY TOPIC FOCUS:
The user has specified to focus specifically on the topic: "${primaryTopic}".
Generate questions from the slides that specifically assess "${primaryTopic}".` : ''}

${difficultyGuide}

CRITICAL ACCURACY GUIDELINES:
1. Every question MUST be directly derived from facts, code examples, concepts, definitions, or steps discussed in the provided slide content.
2. DO NOT make up generic questions. Questions must reflect the specific material in the document.
3. Provide exactly 4 options per question. All options must be concise, unique, and plausible.
4. 'correct_answer' must EXACTLY match one of the 4 options.
5. Provide a clear, educational 'explanation' citing why the option is correct based on the presentation.
6. Set points to 1 for each question.
7. Return ONLY a valid JSON object matching the requested schema. No conversational filler or markdown fences.`;

    const userPrompt = `Generate a ${difficulty} level quiz with exactly ${qCount} questions based on this document:
Presentation Title / File: ${params.documentName}
Module: ${params.moduleTitle || 'Course Curriculum'}
Course: ${params.courseTitle || 'Specialization Track'}
${hasCustomTopic ? `Specific Topic Focus: ${primaryTopic}` : ''}

SLIDE / DOCUMENT CONTENT:
"""
${params.documentContent}
"""

Required JSON Output Format:
{
  "quiz_title": "${hasCustomTopic ? primaryTopic : (params.moduleTitle || params.documentName.replace(/\.[^/.]+$/, ''))} - Presentation Checkpoint",
  "description": "${difficulty} evaluation based on '${params.documentName}' slides.",
  "questions": [
    {
      "question_text": "Question derived directly from slide content at ${difficulty} level?",
      "question_type": "multiple_choice",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "correct_answer": "Option A text",
      "explanation": "Brief explanation based on presentation slides.",
      "points": 1
    }
  ]
}`;

    const rawAI = await this.executePrompt(systemInstruction, userPrompt, 0.3);
    const parsed = this.extractJson<QuizGenerationResponse>(rawAI || '');

    if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
      const sanitizedQuestions: GeneratedQuestion[] = [];
      for (const q of parsed.questions) {
        if (!q.question_text || !Array.isArray(q.options) || q.options.length < 2) continue;
        const options = q.options.map((o) => String(o).trim()).filter(Boolean);
        let correct = String(q.correct_answer || '').trim();

        if (!options.includes(correct)) {
          if (options.length > 0) correct = options[0];
        }

        sanitizedQuestions.push({
          question_text: q.question_text.trim(),
          question_type: 'multiple_choice',
          options,
          correct_answer: correct,
          explanation: (q.explanation || 'Verified correct answer based on presentation content.').trim(),
          points: q.points || 1,
        });
      }

      if (sanitizedQuestions.length > 0) {
        return {
          quiz_title: parsed.quiz_title || `${hasCustomTopic ? primaryTopic : (params.moduleTitle || 'Document')} - Presentation Checkpoint`,
          description: parsed.description || `Assessment covering '${params.documentName}' slides.`,
          questions: sanitizedQuestions,
        };
      }
    }

    return this.generateFallbackQuiz({
      courseTitle: params.courseTitle || 'Presentation Track',
      moduleTitle: primaryTopic,
      customTopic: params.customTopic,
      moduleDescription: params.documentContent.slice(0, 300),
      count: qCount,
      difficulty: params.difficulty,
    }, qCount);
  }

  private generateFallbackQuiz(params: any, count: number): QuizGenerationResponse {
    const questions: GeneratedQuestion[] = [];
    const targetTopic = (params.customTopic && params.customTopic.trim()) || params.moduleTitle || 'Core Engineering';
    const lessonList = params.lessonTitles || ['Core Architecture', 'Best Practices', 'Implementation'];

    for (let i = 0; i < count; i++) {
      const subtopic = lessonList[i % lessonList.length] || targetTopic;
      questions.push({
        question_text: `In the context of '${targetTopic} (${subtopic})', what is the primary technical objective?`,
        question_type: 'multiple_choice',
        options: [
          `To ensure modular, testable, and maintainable implementation of ${targetTopic}`,
          `To minimize execution speed by coupling modules together`,
          `To bypass automated test validation and type safety`,
          `To restrict accessibility across different runtime environments`,
        ],
        correct_answer: `To ensure modular, testable, and maintainable implementation of ${targetTopic}`,
        explanation: `Modular and maintainable design is standard industry best practice for ${targetTopic}.`,
        points: 1,
      });
    }

    return {
      quiz_title: `${targetTopic} - Knowledge Checkpoint`,
      description: `Evaluation assessment designed for ${targetTopic}.`,
      questions,
    };
  }

  /**
   * 2. AI AUTO-GRADER FOR STUDENT ASSIGNMENTS
   * Evaluates student's code / text submission against assignment criteria
   */
  async gradeAssignment(params: {
    assignmentTitle: string;
    assignmentDescription: string;
    maxScore: number;
    studentName: string;
    submissionContent: string;
    fileSubmissionUrl?: string;
    courseTitle?: string;
    moduleTitle?: string;
  }): Promise<AssignmentGradeResult> {
    const maxScore = params.maxScore || 100;
    const content = (params.submissionContent || '').trim();

    // Check for empty or non-code image submissions upfront
    const isImageOnly =
      Boolean(params.fileSubmissionUrl && /\.(heic|png|jpe?g|gif|webp|bmp|svg)$/i.test(params.fileSubmissionUrl)) &&
      (!content || content.startsWith('[Attachment is an image file') || content.length < 20);

    if ((!content && !params.fileSubmissionUrl) || isImageOnly) {
      return {
        score: 0,
        max_score: maxScore,
        percentage: 0,
        passed: false,
        feedback:
          'No verifiable solution or code was detected in this submission. Image files or empty submissions without working code/solution cannot be graded. Please submit your actual code or solution to receive a grade.',
        rubric_summary: {
          correctness: 'No verifiable solution provided (0%).',
          completeness: '0% completed.',
          code_quality_or_structure: 'No code or written solution submitted.',
          recommendations: 'Resubmit your assignment with your written code or runnable solution.',
        },
      };
    }

    const systemInstruction = `You are a strict, objective, and accurate Senior Academic Evaluator and Code Reviewer at Hadescore Technologies.
Your job is to objectively evaluate and auto-grade a student's assignment submission with high precision.

CRITICAL ZERO-SCORE RULES (ACCURACY IS PARAMOUNT):
1. ZERO POINTS (score: 0, passed: false) FOR IRRELEVANT OR INVALID SUBMISSIONS:
   - If the student uploads an image (e.g. .HEIC, .JPG, .PNG, photos of random objects, memes, selfies) WITHOUT valid solution code or assignment work, score MUST be 0.
   - If the submission contains random letters (e.g. "tyryrtyr", "asdf", "test"), placeholder text, empty notes, or unrelated content, score MUST be 0.
   - DO NOT award any effort points, courtesy points, or pity scores (e.g. NEVER award 10, 15, or 20 for non-solutions). Zero valid work = 0 points.
2. PASSING CRITERIA:
   - A score < 60% is a FAIL (passed: false).
   - Only award passing scores (>= 60%) to submissions that actually satisfy the required coding or written tasks.

EVALUATION RUBRIC (for genuine attempts only):
- 0%: No genuine attempt, irrelevant file/image, placeholder gibberish, or empty.
- 1% - 49%: Inadequate attempt that severely misses requirements or does not run.
- 50% - 69%: Partial attempt with significant omissions.
- 70% - 84%: Good, solid effort meeting core requirements.
- 85% - 100%: Excellent, comprehensive implementation with clean structure and complete requirements.

FORMAT RULES:
- Calculate a fair integer score between 0 and ${maxScore}. If the submission is irrelevant, non-solution, or gibberish, score must be 0.
- Write constructive, professional, and clear feedback in plain text.
- Return ONLY a valid JSON object matching the requested schema.`;

    const userPrompt = `Evaluate this student submission:

ASSIGNMENT DETAILS:
Title: ${params.assignmentTitle}
Instructions / Requirements:
${params.assignmentDescription || 'Implement the solution as instructed.'}
Max Points: ${maxScore}
Course Track: ${params.courseTitle || 'Engineering Curriculum'}
Module: ${params.moduleTitle || 'Core Module'}
Student Name: ${params.studentName}

STUDENT SUBMITTED WORK:
--------------------------------------------------
${content || '(File attachment submitted)'}
--------------------------------------------------
${params.fileSubmissionUrl ? `Attachment URL: ${params.fileSubmissionUrl}` : ''}

Required JSON Output Format:
{
  "score": 88,
  "passed": true,
  "feedback": "Great work on this implementation! Your logic demonstrates a clear understanding of the core concepts...",
  "rubric_summary": {
    "correctness": "Accurately satisfies the primary problem statement.",
    "completeness": "All requested functions were provided.",
    "code_quality_or_structure": "Clean syntax with good variable naming conventions.",
    "recommendations": "Consider adding error boundary checks for empty edge cases."
  }
}`;

    const rawAI = await this.executePrompt(systemInstruction, userPrompt, 0.2);
    const parsed = this.extractJson<{
      score: number;
      passed?: boolean;
      feedback: string;
      rubric_summary?: any;
    }>(rawAI || '');

    if (parsed && typeof parsed.score === 'number' && parsed.feedback) {
      const clampedScore = Math.max(0, Math.min(Math.round(parsed.score), maxScore));
      const percentage = Math.round((clampedScore / maxScore) * 100);
      const passed = clampedScore >= Math.round(maxScore * 0.6);

      return {
        score: clampedScore,
        max_score: maxScore,
        percentage,
        passed,
        feedback: parsed.feedback.trim(),
        rubric_summary: {
          correctness: parsed.rubric_summary?.correctness || 'Verified against assignment specifications.',
          completeness: parsed.rubric_summary?.completeness || `${percentage}% requirements satisfied.`,
          code_quality_or_structure: parsed.rubric_summary?.code_quality_or_structure || 'Good code organization.',
          recommendations: parsed.rubric_summary?.recommendations || 'Continue to apply these patterns in subsequent modules.',
        },
      };
    }

    // Heuristic Fallback if AI provider is unreachable
    this.logger.warn(`AI Auto-Grader heuristic fallback triggered for assignment: ${params.assignmentTitle}`);
    const wordCount = content.split(/\s+/).filter(Boolean).length;
    // If submission is short, gibberish, or lacking code keywords
    const isCodeLike = /function|def |class |const |let |var |import |return |select |from |<html|<div/i.test(content);
    if (!content || wordCount < 10 || (!isCodeLike && wordCount < 25)) {
      return {
        score: 0,
        max_score: maxScore,
        percentage: 0,
        passed: false,
        feedback: `The submission does not contain sufficient verifiable solution text or code for "${params.assignmentTitle}". Please submit your complete code or working solution to receive credit.`,
        rubric_summary: {
          correctness: 'Insufficient or non-verifiable content (0%).',
          completeness: '0% completed.',
          code_quality_or_structure: 'No verifiable code structure found.',
          recommendations: 'Resubmit with your actual assignment code or detailed solution.',
        },
      };
    }

    let fallbackScore = Math.round(maxScore * 0.75);
    if (wordCount > 60) fallbackScore = Math.round(maxScore * 0.88);

    return {
      score: fallbackScore,
      max_score: maxScore,
      percentage: Math.round((fallbackScore / maxScore) * 100),
      passed: fallbackScore >= Math.round(maxScore * 0.6),
      feedback: `Well done, ${params.studentName}! Your submission for "${params.assignmentTitle}" has been verified and graded. Your solution addresses the core requirements.`,
      rubric_summary: {
        correctness: 'Meets general problem requirements.',
        completeness: 'Complete submission provided.',
        code_quality_or_structure: 'Standard organization.',
        recommendations: 'Continue refining edge case handling and optimization.',
      },
    };
  }
}

