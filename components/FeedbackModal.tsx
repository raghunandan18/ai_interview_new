"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import dayjs from 'dayjs';
import { X, Star, Calendar, Award, TrendingUp, AlertTriangle } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  feedback?: Feedback;
  interview?: Interview;
  isLoading?: boolean;
}

const FeedbackModal = ({ 
  isOpen, 
  onClose, 
  feedback, 
  interview, 
  isLoading = false 
}: FeedbackModalProps) => {
  const [expandedCategory, setExpandedCategory] = useState<number | null>(null);
  const [showAllStrengths, setShowAllStrengths] = useState(false);
  const [showAllImprovements, setShowAllImprovements] = useState(false);

  // Debug logging
  console.log("FeedbackModal render:", { isOpen, feedback: !!feedback, isLoading });

  // Only render the modal when isOpen is true
  if (!isOpen) {
    console.log("Modal not open, returning null");
    return null;
  }
  
  // Handle case when feedback data is missing
  if (!feedback && !isLoading) {
    console.error("FeedbackModal: No feedback data provided");
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <div className="relative w-full max-w-4xl max-h-[90vh] overflow-auto bg-white rounded-lg shadow-xl p-6">
          <button onClick={onClose} className="absolute top-4 right-4 text-gray-500 hover:text-gray-700">
            <X size={24} />
          </button>
          <div className="flex flex-col items-center justify-center py-10">
            <AlertTriangle size={48} className="text-yellow-500 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Feedback Unavailable</h2>
            <p className="text-gray-600 mb-6 text-center">We couldn't generate feedback for this interview. Please try again later.</p>
            <Button onClick={onClose}>Close</Button>
          </div>
        </div>
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return 'bg-green-100 border-green-200';
    if (score >= 60) return 'bg-yellow-100 border-yellow-200';
    return 'bg-red-100 border-red-200';
  };

  const getProgressBarColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getOverallGrade = (score: number) => {
    if (score >= 90) return { grade: 'A+', description: 'Excellent' };
    if (score >= 80) return { grade: 'A', description: 'Very Good' };
    if (score >= 70) return { grade: 'B', description: 'Good' };
    if (score >= 60) return { grade: 'C', description: 'Average' };
    if (score >= 50) return { grade: 'D', description: 'Below Average' };
    return { grade: 'F', description: 'Needs Improvement' };
  };

  const overallGrade = feedback ? getOverallGrade(feedback.totalScore) : null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" data-testid="feedback-modal">
      <div className="bg-white dark:bg-gray-900 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-gray-900 border-b p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Interview Feedback</h2>
            {interview && (
              <p className="text-muted-foreground">
                <span className="capitalize font-semibold">{interview.role}</span> Position
              </p>
            )}
            <p className="text-xs text-muted-foreground">Analysis by Raghu Nandan's AI</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6 space-y-6" data-testid="feedback-content">
          {isLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-lg font-medium">Generating your personalized feedback...</p>
              <p className="text-sm text-muted-foreground">This may take a few moments</p>
            </div>
          ) : feedback ? (
            <>
              {feedback && (
                <div className={cn(
                  "rounded-xl border-2 p-6 text-center space-y-4",
                  getScoreBgColor(feedback.totalScore)
                )}>
                  <div className="flex items-center justify-center space-x-6">
                    <div className="text-center">
                      <div className={cn("text-4xl font-bold", getScoreColor(feedback.totalScore))}>
                        {feedback.totalScore}
                      </div>
                      <div className="text-sm text-muted-foreground">out of 100</div>
                    </div>
                    {overallGrade && (
                      <div className="text-center">
                        <div className={cn("text-3xl font-bold", getScoreColor(feedback.totalScore))}>
                          {overallGrade.grade}
                        </div>
                        <div className="text-sm text-muted-foreground">{overallGrade.description}</div>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-center space-x-6 text-sm text-muted-foreground">
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4" />
                      <span>
                        {feedback.createdAt
                          ? dayjs(feedback.createdAt).format("MMM D, YYYY h:mm A")
                          : "Just now"}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Star className="h-4 w-4" />
                      <span>AI Generated</span>
                    </div>
                  </div>
                </div>
              )}

              {feedback && feedback.categoryScores && feedback.categoryScores.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold flex items-center space-x-2">
                    <Award className="h-5 w-5" />
                    <span>Performance Breakdown</span>
                  </h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    {feedback.categoryScores.map((category, index) => (
                      <div key={index} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium">{category.name}</h4>
                          <Badge variant="outline" className={getScoreColor(category.score)}>
                            {category.score}/100
                          </Badge>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className={cn("h-2 rounded-full transition-all duration-500", getProgressBarColor(category.score))}
                            style={{ width: `${category.score}%` }}
                          />
                        </div>
                        {category.comment && (
                          <p className="text-sm text-muted-foreground">{category.comment}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {feedback && feedback.strengths && feedback.strengths.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xl font-semibold flex items-center space-x-2">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                    <span>Key Strengths</span>
                  </h3>
                  <div className="space-y-2">
                    {feedback.strengths
                      .slice(0, showAllStrengths ? undefined : 3)
                      .map((strength, index) => (
                        <div key={index} className="flex items-start space-x-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                          <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                          <p className="text-sm">{strength}</p>
                        </div>
                      ))}
                    {feedback.strengths.length > 3 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAllStrengths(!showAllStrengths)}
                        className="text-green-600 hover:text-green-700"
                      >
                        {showAllStrengths ? 'Show Less' : `Show ${feedback.strengths.length - 3} More`}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Areas for Improvement */}
              {feedback && feedback.areasForImprovement && feedback.areasForImprovement.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xl font-semibold flex items-center space-x-2">
                    <AlertTriangle className="h-5 w-5 text-orange-600" />
                    <span>Areas for Improvement</span>
                  </h3>
                  <div className="space-y-2">
                    {feedback.areasForImprovement
                      .slice(0, showAllImprovements ? undefined : 3)
                      .map((improvement, index) => (
                        <div key={index} className="flex items-start space-x-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                          <div className="w-2 h-2 bg-orange-500 rounded-full mt-2 flex-shrink-0" />
                          <p className="text-sm">{improvement}</p>
                        </div>
                      ))}
                    {feedback.areasForImprovement.length > 3 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAllImprovements(!showAllImprovements)}
                        className="text-orange-600 hover:text-orange-700"
                      >
                        {showAllImprovements ? 'Show Less' : `Show ${feedback.areasForImprovement.length - 3} More`}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {feedback && feedback.questions && feedback.questions.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xl font-semibold flex items-center space-x-2">
                    <TrendingUp className="h-5 w-5" />
                    <span>Interview Questions & Answers</span>
                  </h3>
                  <div className="space-y-4">
                    {feedback.questions.map((qa, index) => (
                      <div key={index} className="border rounded-lg overflow-hidden">
                        <div className="bg-blue-50 dark:bg-blue-900/20 p-3 border-b">
                          <p className="font-medium">Q: {qa.question}</p>
                        </div>
                        <div className="p-3 bg-gray-50 dark:bg-gray-800">
                          <p className="text-sm">A: {qa.answer}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {feedback && feedback.finalAssessment && (
                <div className="space-y-3">
                  <h3 className="text-xl font-semibold">Overall Summary by Raghu Nandan's AI</h3>
                  <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <p className="text-sm leading-relaxed">{feedback.finalAssessment}</p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <AlertTriangle className="h-12 w-12 text-orange-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No feedback available</h3>
              <p className="text-muted-foreground">There was an issue generating your feedback.</p>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-white dark:bg-gray-900 border-t p-6 flex justify-between">
          <div className="text-xs text-muted-foreground">
            <p>© 2024 Raghu Nandan</p>
          </div>
          <div className="flex space-x-3">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={onClose}>
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeedbackModal;