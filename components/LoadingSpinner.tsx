"use client";

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  text?: string;
  fullScreen?: boolean;
}

const LoadingSpinner = ({ 
  size = 'md', 
  className, 
  text, 
  fullScreen = false 
}: LoadingSpinnerProps) => {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
    xl: 'h-12 w-12'
  };

  const textSizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl'
  };

  const spinner = (
    <div className={cn(
      'flex flex-col items-center justify-center gap-3',
      fullScreen && 'min-h-screen',
      className
    )}>
      <Loader2 className={cn(
        'animate-spin text-blue-600',
        sizeClasses[size]
      )} />
      {text && (
        <p className={cn(
          'text-muted-foreground font-medium',
          textSizeClasses[size]
        )}>
          {text}
        </p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center">
        {spinner}
      </div>
    );
  }

  return spinner;
};

export default LoadingSpinner;

// Skeleton loading components
export const SkeletonCard = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse', className)}>
    <div className="bg-gray-200 rounded-lg p-6 space-y-4">
      <div className="flex items-center space-x-4">
        <div className="bg-gray-300 rounded-full h-10 w-10"></div>
        <div className="space-y-2 flex-1">
          <div className="bg-gray-300 h-4 rounded w-3/4"></div>
          <div className="bg-gray-300 h-3 rounded w-1/2"></div>
        </div>
      </div>
      <div className="space-y-2">
        <div className="bg-gray-300 h-3 rounded"></div>
        <div className="bg-gray-300 h-3 rounded w-5/6"></div>
      </div>
    </div>
  </div>
);

export const SkeletonList = ({ count = 3, className }: { count?: number; className?: string }) => (
  <div className={cn('space-y-4', className)}>
    {Array.from({ length: count }).map((_, index) => (
      <SkeletonCard key={index} />
    ))}
  </div>
);

export const SkeletonText = ({ 
  lines = 3, 
  className 
}: { 
  lines?: number; 
  className?: string; 
}) => (
  <div className={cn('animate-pulse space-y-2', className)}>
    {Array.from({ length: lines }).map((_, index) => (
      <div 
        key={index}
        className={cn(
          'bg-gray-200 h-4 rounded',
          index === lines - 1 ? 'w-3/4' : 'w-full'
        )}
      />
    ))}
  </div>
);



export const FeedbackSkeleton = () => (
  <div className="animate-pulse space-y-6">
    <div className="bg-gray-100 rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="bg-gray-300 h-8 rounded w-48"></div>
        <div className="bg-gray-300 h-12 w-12 rounded-full"></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="bg-gray-200 rounded-lg p-4">
            <div className="bg-gray-300 h-4 rounded w-24 mb-2"></div>
            <div className="bg-gray-300 h-8 rounded w-16"></div>
          </div>
        ))}
      </div>
    </div>
    <div className="bg-gray-100 rounded-lg p-6">
      <div className="bg-gray-300 h-6 rounded w-32 mb-4"></div>
      <SkeletonText lines={4} />
    </div>
  </div>
);