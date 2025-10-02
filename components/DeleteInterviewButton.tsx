"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { deleteInterview } from "@/lib/actions/general.actions";

interface DeleteInterviewButtonProps {
  interviewId: string;
}

const DeleteInterviewButton = ({ interviewId }: DeleteInterviewButtonProps) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this interview? This action cannot be undone.")) {
      return;
    }

    setIsDeleting(true);
    try {
      const result = await deleteInterview(interviewId);
      if (result.success) {
        router.refresh(); // Refresh the page to update the interview list
      } else {
        alert("Failed to delete interview: " + (result.error || "Unknown error"));
      }
    } catch (error) {
      console.error("Error deleting interview:", error);
      alert("Failed to delete interview. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Button
      onClick={handleDelete}
      disabled={isDeleting}
      className="btn-secondary text-destructive hover:bg-destructive/10"
      size="sm"
    >
      {isDeleting ? "Deleting..." : "Delete"}
    </Button>
  );
};

export default DeleteInterviewButton;