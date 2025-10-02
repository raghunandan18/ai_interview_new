import { db } from "@/firebase/admin";

export async function GET() {
  try {
    // Get all interviews
    const allInterviews = await db.collection("interviews").get();
    
    const interviews = allInterviews.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Get all feedback
    const allFeedback = await db.collection("feedback").get();
    
    const feedback = allFeedback.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    return Response.json({
      success: true,
      data: {
        interviews: interviews,
        feedback: feedback,
        totalInterviews: interviews.length,
        totalFeedback: feedback.length
      }
    }, { status: 200 });
  } catch (error) {
    console.error("Debug error:", error);
    return Response.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}