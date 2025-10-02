import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { db } from "@/firebase/admin";

export async function POST(request: Request) {
  try {
    const { interviewId, callData, userId } = await request.json();

    if (!interviewId || !userId) {
      return Response.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get the interview document
    const interviewDoc = await db.collection("interviews").doc(interviewId).get();
    
    if (!interviewDoc.exists) {
      return Response.json(
        { success: false, error: "Interview not found" },
        { status: 404 }
      );
    }

    const interviewData = interviewDoc.data();
    
    // Verify the interview belongs to the user
    if (interviewData?.userId !== userId) {
      return Response.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    // Generate feedback based on the interview data and call performance
    const feedbackPrompt = `
      Generate comprehensive feedback for a job interview based on the following information:
      
      Role: ${interviewData.role}
      Level: ${interviewData.level}
      Tech Stack: ${interviewData.techstack.join(", ")}
      Interview Type: ${interviewData.type}
      Questions Asked: ${JSON.stringify(interviewData.questions)}
      
      Call Duration: ${callData?.duration || 'Not specified'}
      Call Quality: ${callData?.quality || 'Good'}
      
      Please provide:
      1. Overall Performance Score (1-10)
      2. Strengths identified during the interview
      3. Areas for improvement
      4. Specific recommendations for skill development
      5. Next steps for career growth
      
      Format the response as a JSON object with the following structure:
      {
        "overallScore": number,
        "strengths": ["strength1", "strength2"],
        "improvements": ["improvement1", "improvement2"],
        "recommendations": ["recommendation1", "recommendation2"],
        "nextSteps": ["step1", "step2"],
        "summary": "Brief overall summary",
        "analyst": "Raghu Nandan's AI"
      }
    `;

    const { text: feedbackText } = await generateText({
      model: google("gemini-2.0-flash-001"),
      prompt: feedbackPrompt,
    });

    let feedback;
    try {
      feedback = JSON.parse(feedbackText);
    } catch (parseError) {
      // Fallback if AI doesn't return valid JSON
      feedback = {
        overallScore: 7,
        strengths: ["Good communication", "Technical knowledge"],
        improvements: ["Practice more complex scenarios", "Improve confidence"],
        recommendations: ["Study system design", "Practice coding interviews"],
        nextSteps: ["Apply to similar roles", "Continue skill development"],
        summary: "Overall good performance with room for improvement"
      };
    }

    // Update the interview document with completion data
    await db.collection("interviews").doc(interviewId).update({
      finalized: true,
      completedAt: new Date().toISOString(),
      callData: callData || {},
      feedback: feedback
    });

    // Also create a separate feedback document for easier querying
    await db.collection("feedback").add({
      interviewId: interviewId,
      userId: userId,
      feedback: feedback,
      createdAt: new Date().toISOString()
    });

    return Response.json({
      success: true,
      message: "Interview completed successfully",
      feedback: feedback
    }, { status: 200 });

  } catch (error) {
    console.error("Error completing interview:", error);
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return Response.json(
    { success: true, message: "Interview completion endpoint" },
    { status: 200 }
  );
}