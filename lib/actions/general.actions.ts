"use server";

import { generateObject } from "ai";
import { google } from "@ai-sdk/google";

import { db } from "@/firebase/admin";
import { feedbackSchema } from "@/constants";
import { cache, cacheKeys, cacheTTL, invalidateCache } from "@/lib/cache";

export async function createFeedback(params: CreateFeedbackParams) {
  const { interviewId, userId, transcript, feedbackId } = params;

  try {
    console.log('Creating feedback for interview:', interviewId);
    console.log('Transcript length:', transcript.length);
    
    if (!transcript || transcript.length === 0) {
      console.log('No transcript available for feedback generation');
      return { success: false, error: 'No transcript available' };
    }
    
    const formattedTranscript = transcript
      .filter(sentence => sentence && sentence.role && sentence.content) // Filter out undefined/invalid items
      .map(
        (sentence: { role: string; content: string }) =>
          `- ${sentence.role}: ${sentence.content}\n`
      )
      .join("");
      
    // Ensure we have a valid transcript for processing
    if (!formattedTranscript || formattedTranscript.trim() === "") {
      console.log('Formatted transcript is empty after processing');
      return { success: false, error: 'Invalid transcript format' };
    }

    // Extract questions asked during the interview
    const interviewerMessages = transcript.filter(msg => msg && msg.role === 'assistant');
    const candidateMessages = transcript.filter(msg => msg && msg.role === 'user');
    
    const questionsAsked = interviewerMessages
      .map(msg => msg.content)
      .filter(content => content.includes('?') || content.toLowerCase().includes('tell me') || content.toLowerCase().includes('describe'))
      .slice(0, 10); // Limit to first 10 questions
    
    const { object } = await generateObject({
      model: google("gemini-2.0-flash-001"),
      schema: feedbackSchema,
      prompt: `
        You are an AI interviewer analyzing a mock interview. Your task is to evaluate the candidate based on structured categories. Be thorough and detailed in your analysis. Don't be lenient with the candidate. If there are mistakes or areas for improvement, point them out.
        
        INTERVIEW TRANSCRIPT:
        ${formattedTranscript}
        
        QUESTIONS ASKED DURING INTERVIEW:
        ${questionsAsked.map((q, i) => `${i + 1}. ${q}`).join('\n')}
        
        ANALYSIS REQUIREMENTS:
        Please score the candidate from 0 to 100 in the following areas. You must include exactly these categories with these exact names:
        - Communication Skills: Clarity, articulation, structured responses, ability to express ideas clearly.
        - Technical Knowledge: Understanding of key concepts for the role, depth of technical expertise.
        - Problem Solving: Ability to analyze problems, propose solutions, think critically.
        - Cultural Fit: Alignment with company values, teamwork, adaptability.
        - Confidence and Clarity: Confidence in responses, engagement level, clarity of thought.
        
        FEEDBACK REQUIREMENTS:
        - Provide specific examples from the transcript to support your scores
        - Identify at least 3-5 concrete strengths with examples
        - Identify at least 3-5 specific areas for improvement with actionable tips
        - Write a comprehensive final assessment (150-200 words) that summarizes the candidate's performance
        - Reference specific questions and answers when possible
        - Be constructive but honest in your evaluation
        `,
      system:
        "You are a professional interviewer analyzing a mock interview. Provide detailed, constructive feedback based on the candidate's responses to specific questions. Include concrete examples and actionable improvement suggestions. Your response must follow the exact schema structure with the specified category names. Do not add or modify the schema structure.",
    });

    // Ensure all values are defined before saving to Firestore
    const feedback = {
      interviewId: interviewId || '',
      userId: userId || '',
      totalScore: object.totalScore || 0,
      categoryScores: object.categoryScores || [],
      strengths: object.strengths || [],
      areasForImprovement: object.areasForImprovement || [],
      finalAssessment: object.finalAssessment || '',
      createdAt: new Date().toISOString(),
    };

    let feedbackRef;

    if (feedbackId) {
      feedbackRef = db.collection("feedback").doc(feedbackId);
    } else {
      feedbackRef = db.collection("feedback").doc();
    }

    await feedbackRef.set(feedback);

    // Invalidate related caches
    invalidateCache.feedback(interviewId, userId);
    invalidateCache.userInterviews(userId);

    console.log('Feedback generated successfully:', feedbackRef.id);
    return { success: true, feedbackId: feedbackRef.id };
  } catch (error: any) {
    console.error("Error saving feedback:", error);
    console.error("Error details:", {
      message: error?.message,
      stack: error?.stack,
      interviewId,
      userId,
      transcriptLength: transcript?.length || 0
    });
    
    let errorMessage = 'Unknown error occurred while generating feedback';
    
    if (error?.message?.includes('network')) {
      errorMessage = 'Network error occurred. Please check your connection and try again.';
    } else if (error?.message?.includes('timeout')) {
      errorMessage = 'Request timed out. Please try again later.';
    } else if (error?.message?.includes('permission')) {
      errorMessage = 'Permission denied. You may not have access to this resource.';
    } else if (error?.message) {
      errorMessage = error.message;
    }
    
    console.log('Raghu Nandan\'s error handler:', errorMessage);
    
    return { success: false, error: errorMessage };
  }
}

export async function getInterviewById(id: string): Promise<Interview | null> {
  const interview = await db.collection("interviews").doc(id).get();

  return interview.data() as Interview | null;
}

export async function getFeedbackByInterviewId(
  params: GetFeedbackByInterviewIdParams
): Promise<Feedback | null> {
  const { interviewId, userId } = params;

  const querySnapshot = await db
    .collection("feedback")
    .where("interviewId", "==", interviewId)
    .where("userId", "==", userId)
    .limit(1)
    .get();

  if (querySnapshot.empty) return null;

  const feedbackDoc = querySnapshot.docs[0];
  return { id: feedbackDoc.id, ...feedbackDoc.data() } as Feedback;
}

export async function getLatestInterviews(
  params: GetLatestInterviewsParams
): Promise<Interview[] | null> {
  const { userId, limit = 20 } = params;

  if (!userId) {
    console.log("getLatestInterviews: No userId provided");
    return [];
  }

  try {
    console.log("getLatestInterviews: Fetching finalized interviews, excluding userId:", userId);
    // Simplified query to avoid composite index requirement
    const interviews = await db
      .collection("interviews")
      .where("finalized", "==", true)
      .limit(limit)
      .get();

    console.log("getLatestInterviews: Found", interviews.docs.length, "finalized interviews");
    
    const interviewData = interviews.docs
      .map((doc) => {
        const data = doc.data();
        console.log("getLatestInterviews: Interview data:", { id: doc.id, ...data });
        return {
          id: doc.id,
          ...data,
        };
      })
      .filter((interview: any) => {
        const isOwnInterview = interview.userId === userId;
        console.log("getLatestInterviews: Filtering interview", interview.id, "- isOwnInterview:", isOwnInterview);
        return !isOwnInterview;
      }) as Interview[]; // Filter out user's own interviews
    
    console.log("getLatestInterviews: After filtering, have", interviewData.length, "interviews");
    
    // Sort by createdAt in JavaScript
    const sorted = interviewData.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    
    console.log("getLatestInterviews: Returning", sorted.length, "sorted interviews");
    return sorted;
  } catch (error) {
    console.error("Error fetching latest interviews:", error);
    return [];
  }
}

export async function getInterviewsByUserId(
  userId: string
): Promise<Interview[] | null> {
  if (!userId) {
    console.log("getInterviewsByUserId: No userId provided");
    return [];
  }
  
  try {
    console.log("getInterviewsByUserId: Fetching finalized interviews for userId:", userId);
    const interviews = await db
      .collection("interviews")
      .where("userId", "==", userId)
      .where("finalized", "==", true)
      .get();

    console.log("getInterviewsByUserId: Found", interviews.docs.length, "finalized interviews");
    
    const interviewData = interviews.docs.map((doc) => {
      const data = doc.data();
      console.log("getInterviewsByUserId: Interview data:", { id: doc.id, ...data });
      return {
        id: doc.id,
        ...data,
      };
    }) as Interview[];
    
    // Sort by createdAt in JavaScript instead of Firestore
    const sorted = interviewData.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    
    console.log("getInterviewsByUserId: Returning", sorted.length, "sorted finalized interviews");
    return sorted;
  } catch (error) {
    console.error("Error fetching interviews:", error);
    return [];
  }
}

export async function deleteInterview(interviewId: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Get interview data first to invalidate user-specific cache
    const interviewDoc = await db.collection("interviews").doc(interviewId).get();
    const interviewData = interviewDoc.data();
    const userId = interviewData?.userId;
    
    // Delete the interview document
    await db.collection("interviews").doc(interviewId).delete();
    
    // Also delete associated feedback if it exists
    const feedbackQuery = await db
      .collection("feedback")
      .where("interviewId", "==", interviewId)
      .get();
    
    const batch = db.batch();
    feedbackQuery.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });
    
    await batch.commit();
    
    // Invalidate related caches
    if (userId) {
      invalidateCache.interview(interviewId, userId);
    }
    
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting interview:", error);
    return { success: false, error: error?.message || 'Unknown error' };
  }
}

// Cached versions of data fetching functions
export async function getCachedInterviewById(interviewId: string): Promise<Interview | null> {
  const key = cacheKeys.interview(interviewId);
  const cached = cache.get(key);
  if (cached !== null) {
    return cached;
  }
  
  const result = await getInterviewById(interviewId);
  cache.set(key, result, cacheTTL.interview);
  return result;
}

export async function getCachedFeedbackByInterviewId(
  params: GetFeedbackByInterviewIdParams
): Promise<Feedback | null> {
  const key = cacheKeys.feedback(params.interviewId, params.userId);
  const cached = cache.get(key);
  if (cached !== null) {
    return cached;
  }
  
  const result = await getFeedbackByInterviewId(params);
  cache.set(key, result, cacheTTL.feedback);
  return result;
}

export async function getCachedLatestInterviews(
  params: GetLatestInterviewsParams
): Promise<Interview[] | null> {
  const key = cacheKeys.latestInterviews(params.userId);
  const cached = cache.get(key);
  if (cached !== null) {
    return cached;
  }
  
  const result = await getLatestInterviews(params);
  cache.set(key, result, cacheTTL.latestInterviews);
  return result;
}

export async function getCachedInterviewsByUserId(
  userId: string
): Promise<Interview[] | null> {
  const key = cacheKeys.userInterviews(userId);
  const cached = cache.get(key);
  if (cached !== null) {
    return cached;
  }
  
  const result = await getInterviewsByUserId(userId);
  cache.set(key, result, cacheTTL.userInterviews);
  return result;
}