import React from 'react'
import Agent from "@/components/Agent"
import { getCurrentUser } from "@/lib/actions/auth.action"

const page = async () => {
  const user = await getCurrentUser();

  if (!user) {
    return <div>Please sign in to access interviews</div>;
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold mb-2">Start Your Interview with Raghu Nandan's AI</h1>
        <p className="text-muted-foreground">
          Talk to Raghu Nandan's AI interviewer to begin your practice session
        </p>
      </div>

      <Agent 
        userName={user.name} 
        userId={user.id} 
        type="generate" 
      />
    </div>
  )
}

export default page