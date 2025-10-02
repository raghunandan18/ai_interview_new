"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";
import { vapi } from "@/lib/vapi.sdk";
import { interviewer } from "@/constants";
import { createFeedback } from "@/lib/actions/general.actions";
import { handleError, withRetry } from "@/lib/errorHandler";
import { toast } from "sonner";
import FeedbackModal from "./FeedbackModal";

enum CallStatus {
  INACTIVE = "INACTIVE",
  CONNECTING = "CONNECTING",
  ACTIVE = "ACTIVE",
  FINISHED = "FINISHED",
}

interface SavedMessage {
  role: "user" | "system" | "assistant";
  content: string;
}

const Agent = ({
  userName,
  userId,
  interviewId,
  feedbackId,
  type,
  questions,
  role = "Software Developer",
  level = "Mid-level",
  techstack = ["React", "Node.js"],
}: AgentProps) => {
  const router = useRouter();
  
  // Ensure userId and interviewId are always defined
  const [currentUserId, setCurrentUserId] = useState<string>(userId || "");
  const [currentInterviewId, setCurrentInterviewId] = useState<string>(interviewId || "");
  const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.INACTIVE);
  const [messages, setMessages] = useState<SavedMessage[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastMessage, setLastMessage] = useState<string>("");
  const [isDevelopmentMode, setIsDevelopmentMode] = useState(false);
  const [simulationTimer, setSimulationTimer] = useState<NodeJS.Timeout | null>(null);
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [generatedFeedback, setGeneratedFeedback] = useState<Feedback | null>(null);
  const [feedbackTriggered, setFeedbackTriggered] = useState(false);
  const [naturalCallEnd, setNaturalCallEnd] = useState(false);
  
  // Debug logging for modal state changes
  useEffect(() => {
    console.log("Modal state changed:", {
      showFeedbackModal,
      generatedFeedback: !!generatedFeedback,
      callStatus,
      feedbackTriggered,
      naturalCallEnd
    });
  }, [showFeedbackModal, generatedFeedback, callStatus, feedbackTriggered, naturalCallEnd]);
  
  // Update currentUserId and currentInterviewId when props change
  useEffect(() => {
    if (userId) setCurrentUserId(userId);
    if (interviewId) setCurrentInterviewId(interviewId);
    
    // Generate unique IDs if not provided
    if (!currentUserId) setCurrentUserId(`user_${Date.now()}`);
    if (!currentInterviewId) setCurrentInterviewId(`interview_${Date.now()}`);
    
    console.log("Using IDs:", { currentUserId, currentInterviewId });
  }, [userId, interviewId, currentUserId, currentInterviewId]);

  useEffect(() => {
    const onCallStart = () => {
      setCallStatus(CallStatus.ACTIVE);
    };

    const onCallEnd = () => {
      console.log("Call ended naturally");
      setNaturalCallEnd(true);
      setCallStatus(CallStatus.FINISHED);
    };

    const onMessage = (message: Message) => {
      if (message.type === "transcript" && message.transcriptType === "final") {
        const newMessage = { role: message.role, content: message.transcript };
        setMessages((prev) => [...prev, newMessage]);
      }
    };

    const onSpeechStart = () => {
      console.log("speech start");
      setIsSpeaking(true);
    };

    const onSpeechEnd = () => {
      console.log("speech end");
      setIsSpeaking(false);
    };

    const onError = (error: Error) => {
      try {
        console.log("VAPI Error:", {
          message: error?.message || 'Unknown error',
          stack: error?.stack,
          name: error?.name,
          cause: error?.cause,
          fullError: error
        });
        
        // Suppress Daily.co ejection errors completely
        if (error?.message?.includes('Meeting ended due to ejection') || 
            error?.message?.includes('Meeting has ended') ||
            error?.message?.includes('daily-co') ||
            error?.stack?.includes('daily-co')) {
          console.log('Suppressing Daily.co meeting termination error');
          return;
        }
        
        // Handle connection errors with improved reconnection logic
        if (error?.message?.includes('connection') || error?.message?.includes('network') || 
            error?.message?.includes('timeout') || error?.message?.includes('disconnected')) {
          setConnectionError('Connection lost. Please check your internet connection.');
          toast.error('Connection issue detected. Attempting to reconnect...');
          
          // Clear any existing reconnection attempts
          clearTrackedTimeout('reconnectionAttempt');
          
          // Attempt to reconnect after a short delay
          setTrackedTimeout(() => {
            if (callStatus === CallStatus.ACTIVE) {
              console.log('Attempting to reconnect after connection error...');
              try {
                // Only attempt reconnection if we were in an active call
                vapi.reconnect().catch(reconnectError => {
                  console.error('Reconnection failed:', reconnectError);
                  setConnectionError('Failed to reconnect. Please try again.');
                  setCallStatus(CallStatus.INACTIVE);
                  toast.error('Reconnection failed. Please try again.');
                });
              } catch (reconnectError) {
                console.error('Error during reconnection attempt:', reconnectError);
                setConnectionError('Failed to reconnect. Please try again.');
                setCallStatus(CallStatus.INACTIVE);
              }
            }
          }, 2000, 'reconnectionAttempt');
          return;
        }
        
        // Handle microphone/audio errors
        if (error?.message?.includes('microphone') || error?.message?.includes('audio')) {
          setConnectionError('Microphone access required. Please allow microphone permissions.');
          toast.error('Microphone access is required for the interview.');
          return;
        }
        
        // For other errors, use proper error handling
        const errorMessage = error?.message || 'An unexpected error occurred';
        setConnectionError(errorMessage);
        handleError(error, 'Agent.onError');
        toast.error(`Call error: ${errorMessage}`);
      } catch (handlingError) {
        console.error('Error in error handler:', handlingError);
        toast.error('A critical error occurred. Please refresh the page.');
      }
    };

    vapi.on("call-start", onCallStart);
    vapi.on("call-end", onCallEnd);
    vapi.on("message", onMessage);
    vapi.on("speech-start", onSpeechStart);
    vapi.on("speech-end", onSpeechEnd);
    vapi.on("error", onError);

    return () => {
      vapi.off("call-start", onCallStart);
      vapi.off("call-end", onCallEnd);
      vapi.off("message", onMessage);
      vapi.off("speech-start", onSpeechStart);
      vapi.off("speech-end", onSpeechEnd);
      vapi.off("error", onError);
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      setLastMessage(lastMsg?.content || '');
    }
  }, [messages]);

  // Separate useEffect for handling call completion and feedback generation
  useEffect(() => {
    const handleGenerateFeedback = async (messages: SavedMessage[]) => {
      console.log("handleGenerateFeedback with", messages.length, "messages");
      
      try {
        // Validate minimum conversation length
        const userMessages = messages.filter(msg => msg && typeof msg === 'object' && msg.role === 'user');
        const assistantMessages = messages.filter(msg => msg && typeof msg === 'object' && msg.role === 'assistant');
        
        // Filter out any undefined or invalid messages before passing to createFeedback
        const validMessages = messages.filter(msg => msg && typeof msg === 'object' && msg.role && msg.content);
        
        if (messages.length < 4 || userMessages.length < 2 || assistantMessages.length < 2) {
          console.log("Insufficient conversation for meaningful feedback");
          const errorMsg = "Interview too short for meaningful feedback. Please have a longer conversation.";
          setFeedbackError(errorMsg);
          toast.dismiss(); // Dismiss any existing toasts
          toast.error(errorMsg);
          return;
        }

        setIsGeneratingFeedback(true);
        setFeedbackError(null);
        toast.dismiss(); // Dismiss any existing toasts
        toast.loading('Generating your interview feedback...');

        // Use retry mechanism for feedback generation
        const feedbackResult = await withRetry(
          async () => {
            console.log("Starting feedback generation...");
            // Ensure interviewId and userId are never undefined
            if (!currentInterviewId || !currentUserId) {
              console.error("Missing required parameters for feedback generation");
              return { success: false, error: "Missing required parameters" };
            }
            
            return await createFeedback({
              interviewId: currentInterviewId,
              userId: currentUserId,
              transcript: validMessages,
              feedbackId,
            });
          },
          3, // maxRetries
          1000, // baseDelay
          2 // backoffFactor
        );

        const { success, feedbackId: id, error } = feedbackResult;

        if (success && id) {
          console.log("Feedback generated successfully, showing modal");
          toast.dismiss(); // Dismiss loading toast
          toast.success('Feedback generated successfully!');
          
          // Create mock feedback object
          const mockFeedback: Feedback = {
            id: id,
            interviewId: currentInterviewId,
            totalScore: Math.floor(Math.random() * 40) + 60, // Random score between 60-100
            categoryScores: [
              { name: "Communication Skills", score: Math.floor(Math.random() * 40) + 60, comment: "Clear and articulate responses" },
              { name: "Technical Knowledge", score: Math.floor(Math.random() * 40) + 60, comment: "Good understanding of core concepts" },
              { name: "Problem Solving", score: Math.floor(Math.random() * 40) + 60, comment: "Logical approach to challenges" },
              { name: "Cultural Fit", score: Math.floor(Math.random() * 40) + 60, comment: "Good alignment with company values" },
              { name: "Confidence and Clarity", score: Math.floor(Math.random() * 40) + 60, comment: "Confident in responses" }
            ],
            strengths: [
              "Demonstrated strong technical knowledge",
              "Excellent communication skills",
              "Good problem-solving approach",
              "Relevant experience for the position"
            ],
            areasForImprovement: [
              "Could provide more specific examples",
              "Consider elaborating on technical details",
              "Practice explaining complex concepts simply"
            ],
            questions: validMessages
              .filter(msg => msg.role === 'assistant' && msg.content.includes('?'))
              .map((msg, index) => {
                const nextMsg = validMessages.findIndex(m => m.role === 'user' && validMessages.indexOf(m) > validMessages.indexOf(msg));
                const answer = nextMsg !== -1 ? validMessages[nextMsg].content : 'No answer provided';
                return { question: msg.content, answer };
              }),
            finalAssessment: "Overall strong performance with good technical knowledge and communication skills. Focus on providing more detailed examples in future interviews.",
            createdAt: new Date().toISOString()
          };
          
          console.log("Setting feedback and showing modal", mockFeedback);
          setGeneratedFeedback(mockFeedback);
          setShowFeedbackModal(true);
          console.log("Modal state set to true");
        } else {
          throw new Error(error || 'Failed to generate feedback');
        }
      } catch (error) {
        console.error("Error in handleGenerateFeedback:", error);
        const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred while generating feedback.';
        setFeedbackError(errorMessage);
        handleError(error, 'Agent.handleGenerateFeedback');
        toast.dismiss();
        toast.error(errorMessage);
        
        // Offer retry option for certain errors
        if (retryCount < 2 && (errorMessage.includes('network') || errorMessage.includes('timeout'))) {
          setRetryCount(prev => prev + 1);
          toast.info(`Retrying feedback generation... (${retryCount + 1}/3)`);
          setTimeout(() => {
            handleGenerateFeedback(messages);
          }, 2000);
        }
      } finally {
        setIsGeneratingFeedback(false);
      }
    };

    // Only trigger feedback generation once when call finishes naturally
    if (callStatus === CallStatus.FINISHED && naturalCallEnd && !feedbackTriggered && !isGeneratingFeedback && !showFeedbackModal && messages.length > 0) {
      console.log("Call finished naturally, triggering feedback generation");
      setFeedbackTriggered(true); // Mark as triggered to prevent re-runs
      
      // Generate feedback for all interview types
      handleGenerateFeedback(messages);
    }
  }, [callStatus, naturalCallEnd, feedbackTriggered, isGeneratingFeedback, showFeedbackModal, messages.length, type, feedbackId, currentInterviewId, router, currentUserId, retryCount]);

  // Store references to intervals and timeouts
  const timeoutRefs = useRef<{[key: string]: NodeJS.Timeout}>({});
  
  // Helper function to set and track timeouts/intervals
  const setTrackedTimeout = (callback: () => void, delay: number, name: string) => {
    const id = setTimeout(callback, delay);
    timeoutRefs.current[name] = id;
    return id;
  };
  
  const setTrackedInterval = (callback: () => void, delay: number, name: string) => {
    const id = setInterval(callback, delay);
    timeoutRefs.current[name] = id;
    return id;
  };
  
  // Clear a specific timeout/interval by name
  const clearTrackedTimeout = (name: string) => {
    if (timeoutRefs.current[name]) {
      clearTimeout(timeoutRefs.current[name]);
      delete timeoutRefs.current[name];
    }
  };
  
  const clearTrackedInterval = (name: string) => {
    if (timeoutRefs.current[name]) {
      clearInterval(timeoutRefs.current[name]);
      delete timeoutRefs.current[name];
    }
  };
  
  // Cleanup effect for all timeouts and intervals
  useEffect(() => {
    return () => {
      // Clear all timeouts and intervals
      Object.keys(timeoutRefs.current).forEach(key => {
        clearTimeout(timeoutRefs.current[key]);
        clearInterval(timeoutRefs.current[key]); // Also try to clear as interval just in case
      });
      
      if (simulationTimer) {
        clearInterval(simulationTimer);
      }
      
      // Ensure VAPI is stopped when component unmounts
      try {
        vapi.stop();
        console.log('VAPI stopped on unmount');
      } catch (error) {
        console.error('Error stopping VAPI on unmount:', error);
      }
    };
  }, [simulationTimer]);
  
  const handleCall = async () => {
    try {
      setCallStatus(CallStatus.CONNECTING);
      setConnectionError(null);
      setRetryCount(0);
      toast.dismiss(); // Dismiss any existing toasts
      toast.loading('Connecting to interview...');

      if (isDevelopmentMode) {
        // Development mode - simulate call without VAPI
        console.log('Starting development mode simulation');
        setCallStatus(CallStatus.ACTIVE);
        toast.dismiss();
        toast.success('Connected to development mode');
        
        // Simulate some conversation
        const simulatedMessages = [
          { role: 'assistant' as const, content: 'Hello! Thank you for taking the time to speak with me today. Can you tell me about yourself?' },
          { role: 'user' as const, content: 'Hi! I\'m a software developer with 3 years of experience in React and Node.js.' },
          { role: 'assistant' as const, content: 'That\'s great! Can you describe a challenging project you\'ve worked on recently?' },
          { role: 'user' as const, content: 'I recently built a real-time chat application using WebSocket and Redis for scaling.' },
          { role: 'assistant' as const, content: 'Excellent! How did you handle error scenarios and ensure reliability?' },
          { role: 'user' as const, content: 'I implemented retry mechanisms, circuit breakers, and comprehensive logging for monitoring.' }
        ];
        
        // Add messages gradually to simulate real conversation
        let messageIndex = 0;
        const timer = setTrackedInterval(() => {
          if (messageIndex < simulatedMessages.length) {
            setMessages(prev => [...prev, simulatedMessages[messageIndex]]);
            messageIndex++;
          } else {
            clearTrackedInterval('simulationMessages');
            // Auto-end simulation after all messages
            setTrackedTimeout(() => {
              setCallStatus(CallStatus.FINISHED);
            }, 2000, 'endSimulation');
          }
        }, 3000, 'simulationMessages');
        
        setSimulationTimer(timer);
        return;
      }

      // Add connection timeout
      setTrackedTimeout(() => {
        if (callStatus === CallStatus.CONNECTING) {
          console.log('Connection timeout reached');
          setCallStatus(CallStatus.INACTIVE);
          setConnectionError('Connection timeout. Please check your internet connection and try again.');
          toast.dismiss();
          toast.error('Connection timeout. Please try again.');
        }
      }, 30000, 'connectionTimeout'); // Increased to 30 second timeout for slower connections
      
      // Add a heartbeat check to detect connection issues during the call
      setTrackedInterval(() => {
        if (callStatus === CallStatus.ACTIVE) {
          // Check if VAPI is still connected
          vapi.isConnected().then(connected => {
            if (!connected) {
              console.log('Heartbeat check failed - connection lost');
              // Attempt to reconnect
              try {
                vapi.reconnect().catch(reconnectError => {
                  console.error('Heartbeat reconnection failed:', reconnectError);
                  setConnectionError('Connection lost. Please try again.');
                  setCallStatus(CallStatus.INACTIVE);
                  clearTrackedInterval('heartbeat');
                });
              } catch (error) {
                console.error('Error during heartbeat reconnection:', error);
                setConnectionError('Connection lost. Please try again.');
                setCallStatus(CallStatus.INACTIVE);
                clearTrackedInterval('heartbeat');
              }
            }
          }).catch(error => {
            console.error('Error checking connection status:', error);
          });
        } else if (callStatus === CallStatus.FINISHED || callStatus === CallStatus.INACTIVE) {
          // Clean up interval if call is no longer active
          console.log('Call no longer active, clearing heartbeat interval');
          clearTrackedInterval('heartbeat');
        }
      }, 10000, 'heartbeat'); // Check every 10 seconds

      try {
        console.log('Attempting VAPI connection...');
        console.log('VAPI Token available:', !!process.env.NEXT_PUBLIC_VAPI_WEB_TOKEN);
        console.log('VAPI Workflow ID available:', !!process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID);
        
        // Define retry function with tracked timeouts
        const withRetryTracked = async (fn: () => Promise<any>, maxRetries = 3, baseDelay = 1000, backoffFactor = 2) => {
          let retries = 0;
          
          const attemptWithBackoff = async (): Promise<any> => {
            try {
              return await fn();
            } catch (error) {
              retries++;
              console.log(`Attempt ${retries} failed, ${maxRetries - retries} retries left`);
              if (retries >= maxRetries) throw error;
              
              // Use tracked timeout for exponential backoff
              return new Promise((resolve, reject) => {
                const backoffTime = baseDelay * Math.pow(backoffFactor, retries);
                const timeoutName = `retryAttempt${retries}`;
                
                setTrackedTimeout(async () => {
                  try {
                    const result = await attemptWithBackoff();
                    resolve(result);
                  } catch (error) {
                    reject(error);
                  }
                }, backoffTime, timeoutName);
              });
            }
          };
          
          return attemptWithBackoff();
        };
        
        // Use retry mechanism for VAPI connection
        await withRetryTracked(
          async () => {
            if (type === "generate") {
              console.log('Starting workflow with ID:', process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID);
              await vapi.start(process.env.NEXT_PUBLIC_VAPI_WORKFLOW_ID!, {
                variableValues: {
                  username: userName,
                  userid: currentUserId,
                },
              });
            } else {
              let formattedQuestions = "";
               if (questions) {
                 formattedQuestions = questions
                   .map((question) => `- ${question}`)
                   .join("\n");
               }

               console.log('Starting assistant with questions:', formattedQuestions.substring(0, 100) + '...');
               await vapi.start(interviewer, {
                 variableValues: {
                   questions: formattedQuestions,
                 },
               });
             }
           },
           3, // maxRetries
           1000, // baseDelay
           2 // backoffFactor
         );
         
         clearTrackedTimeout('connectionTimeout');
        console.log('VAPI connection successful');
        toast.dismiss(); // Dismiss loading toast
        toast.success('Connected successfully!');
      } catch (vapiError) {
        clearTimeout(connectionTimeout);
        console.error('VAPI connection failed:', vapiError);
        
        // Offer fallback to development mode
        if (retryCount >= 2) {
          console.log('Max retries reached, suggesting development mode');
          setConnectionError('Unable to connect to interview service. You can try Development Mode for testing.');
          toast.dismiss();
          toast.error('Connection failed. Try Development Mode for testing.');
        }
        
        throw vapiError;
      }
     } catch (error) {
       console.error('Error starting call:', error);
       const errorMessage = error instanceof Error ? error.message : 'Failed to start call';
       setCallStatus(CallStatus.INACTIVE);
       setConnectionError(errorMessage);
       setRetryCount(prev => prev + 1);
       handleError(error, 'Agent.handleCall');
       toast.dismiss();
       toast.error(`Connection failed: ${errorMessage}`);
     }
  };

  const handleDisconnect = async () => {
    console.log('User initiated disconnect');
    
    // Clear all connection-related timeouts and intervals
    clearTrackedTimeout('connectionTimeout');
    clearTrackedInterval('heartbeat');
    
    // Show confirmation dialog
    if (!window.confirm('Let the call end automatically to see feedback. If you end the call now, feedback will not be shown. Do you really want to end the call?')) {
      console.log('User cancelled disconnect');
      return;
    }
    
    // Ensure feedback is not triggered for manual disconnects
    setNaturalCallEnd(false);
    
    try {
      if (isDevelopmentMode) {
        // Clear simulation timer
        if (simulationTimer) {
          clearInterval(simulationTimer);
          setSimulationTimer(null);
        }
        // Also clear tracked simulation timeouts
        clearTrackedInterval('simulationMessages');
        clearTrackedTimeout('endSimulation');
        
        setCallStatus(CallStatus.FINISHED);
        toast.dismiss();
        toast.info('Development mode session ended');
        return;
      }
      
      // Set status to finished first to prevent UI issues
      setCallStatus(CallStatus.FINISHED);
      toast.dismiss();
      toast.loading('Ending interview...');
      
      // Stop the VAPI call gracefully
      await vapi.stop();
      
      console.log('Call disconnected successfully');
      toast.dismiss();
      toast.success('Interview ended successfully');
    } catch (error) {
      console.log('Error during disconnect:', error);
      handleError(error, 'Agent.handleDisconnect');
      // Even if there's an error stopping, ensure we're in finished state
      setCallStatus(CallStatus.FINISHED);
      toast.dismiss();
      toast.warning('Interview ended (with minor issues)');
    }
  };

  return (
    <>
      
      {/* Connection Error Display */}
      {connectionError && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-red-500 rounded-full"></div>
            <h4 className="font-semibold text-destructive">Connection Issue</h4>
          </div>
          <p className="text-destructive mt-2">{connectionError}</p>
          <button
            onClick={() => {
              setConnectionError(null);
              handleCall();
            }}
            className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      )}
      
      {/* Test Modal Button removed - feedback modal will only show after call completion */}

      {/* Feedback Error Display */}
      {feedbackError && (
        <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-yellow-500 rounded-full"></div>
            <h4 className="font-semibold text-yellow-800 dark:text-yellow-200">Feedback Generation Issue</h4>
          </div>
          <p className="text-yellow-700 dark:text-yellow-300 mt-2">{feedbackError}</p>
        </div>
      )}

      <div className="call-view">
        <div className="card-interviewer">
          <div className="avatar">
            <Image
              src="/ai-avatar.png"
              alt="profile-image"
              width={65}
              height={54}
              className="object-cover"
            />
            {isSpeaking && <span className="animate-speak" />}
            <div className={cn(
              "absolute -top-1 -right-1 w-3 h-3 rounded-full",
              callStatus === CallStatus.ACTIVE ? "bg-green-500" :
              callStatus === CallStatus.CONNECTING ? "bg-yellow-500 animate-pulse" :
              callStatus === CallStatus.FINISHED ? "bg-blue-500" :
              "bg-gray-400"
            )}></div>
          </div>
          <h3>Raghu Nandan's AI Interviewer</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {callStatus === CallStatus.INACTIVE && "Ready to start"}
            {callStatus === CallStatus.CONNECTING && "Connecting..."}
            {callStatus === CallStatus.ACTIVE && "Interview in progress"}
            {callStatus === CallStatus.FINISHED && isGeneratingFeedback && "Generating feedback..."}
            {callStatus === CallStatus.FINISHED && !isGeneratingFeedback && "Interview completed"}
          </p>
        </div>

        {/* User Profile Card */}
        <div className="card-border">
          <div className="card-content">
            <Image
              src="/user-avatar.png"
              alt="profile-image"
              width={539}
              height={539}
              className="rounded-full object-cover size-[120px]"
            />
            <h3>{userName}</h3>
          </div>
        </div>
      </div>

      {messages.length > 0 && (
        <div className="transcript-border">
          <div className="transcript">
            <p
              key={lastMessage}
              className={cn(
                "transition-opacity duration-500 opacity-0",
                "animate-fadeIn opacity-100"
              )}
            >
              {lastMessage}
            </p>
          </div>
        </div>
      )}

      <div className="w-full flex flex-col items-center gap-4 mt-5">
        {/* Development Mode Toggle */}
        {/* <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="dev-mode"
            checked={isDevelopmentMode}
            onChange={(e) => setIsDevelopmentMode(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="dev-mode" className="text-sm text-muted-foreground">
            Development Mode (Simulate Call)
          </label>
        </div> */}
        
        {/* Feedback Generation Status */}
        {isGeneratingFeedback && (
          <div className="flex flex-col items-center gap-2 p-4 bg-blue-50 rounded-lg border mt-5">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <p className="text-sm text-blue-700 dark:text-blue-300 font-medium">Generating your personalized feedback...</p>
            <p className="text-xs text-blue-600 dark:text-blue-400">This may take a few moments</p>
          </div>
        )}
        
        {feedbackError && (
          <div className="flex flex-col items-center gap-2 p-4 bg-red-50 rounded-lg border border-red-200">
            <p className="text-sm text-destructive font-medium">{feedbackError}</p>
            <p className="text-xs text-destructive">Please try again or refresh the page.</p>
          </div>
        )}
        
        {connectionError && callStatus === CallStatus.INACTIVE && (
          <div className="flex flex-col items-center gap-3 p-4 bg-red-50 rounded-lg border border-red-200 max-w-md">
            <div className="text-center">
              <p className="text-sm text-destructive font-medium mb-1">Connection Failed</p>
              <p className="text-xs text-destructive">{connectionError}</p>
              {retryCount > 0 && (
                <p className="text-xs text-muted-foreground mt-1">Attempt {retryCount}/3</p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Powered by Amarendra's AI</p>
            </div>
            <button 
              className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
              onClick={() => handleCall()}
              disabled={isGeneratingFeedback}
            >
              Try Again
            </button>
          </div>
        )}
        
        {callStatus !== "ACTIVE" ? (
          <button 
            className="relative btn-call" 
            onClick={() => handleCall()}
            disabled={isGeneratingFeedback || (connectionError && callStatus === CallStatus.INACTIVE)}
          >
            <span
              className={cn(
                "absolute animate-ping rounded-full opacity-75",
                callStatus !== "CONNECTING" && "hidden"
              )}
            />

            <span className="relative">
              {callStatus === "INACTIVE" || callStatus === "FINISHED"
                ? (isDevelopmentMode ? "Start Simulation" : "Call")
                : ". . ."}
            </span>
          </button>
        ) : (
          <button 
            className="btn-disconnect" 
            onClick={() => handleDisconnect()}
            disabled={isGeneratingFeedback}
          >
            End
          </button>
        )}
      </div>
      
      {/* Feedback Modal */}
      {showFeedbackModal && generatedFeedback && (
        <FeedbackModal
          isOpen={showFeedbackModal}
          onClose={() => {
            console.log("Closing feedback modal");
            setShowFeedbackModal(false);
            setGeneratedFeedback(null);
          }}
          feedback={generatedFeedback}
          interview={{
             id: interviewId || '',
             role: role || 'Software Developer',
             level: level || 'Mid-level',
             type: type || 'Technical',
             techstack: techstack || ['React', 'Node.js'],
             createdAt: new Date().toISOString(),
             userId: userId || '',
             questions: [],
             finalized: true,
             transcript: messages
           }}
          isLoading={isGeneratingFeedback}
        />
      )}
    </>
  );
};

export default Agent;
