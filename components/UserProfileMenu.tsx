"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/actions/auth.action";
import { Button } from "./ui/button";

interface UserProfileMenuProps {
  user: {
    id: string;
    name?: string;
    email?: string;
    image?: string;
  };
}

const UserProfileMenu = ({ user }: UserProfileMenuProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    await signOut();
    router.push("/sign-in");
  };

  return (
    <div className="relative">
      {/* Profile Icon */}
      <button
        onClick={() => setIsMenuOpen(!isMenuOpen)}
        className="flex items-center justify-center w-10 h-10 rounded-full bg-primary-100 hover:bg-primary-200 transition-colors"
      >
        {user.image ? (
          <Image
            src={user.image}
            alt="Profile"
            width={32}
            height={32}
            className="rounded-full object-cover"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-primary-300 flex items-center justify-center">
            <span className="text-white font-semibold text-sm">
              {user.name?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase() || "U"}
            </span>
          </div>
        )}
      </button>

      {/* Dropdown Menu */}
      {isMenuOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-card rounded-lg shadow-lg border border-border z-50">
          <div className="p-3 border-b border-border">
            <p className="font-semibold text-foreground truncate">{user.name || "User"}</p>
            <p className="text-sm text-muted-foreground truncate">{user.email}</p>
            <p className="text-xs text-muted-foreground mt-1">App by Raghu Nandan</p>
          </div>
          
          <div className="p-2">
            <Button
              onClick={handleLogout}
              className="w-full text-left justify-start bg-transparent hover:bg-destructive/10 text-destructive border-none shadow-none"
            >
              <Image
                src="/logout.svg"
                alt="Logout"
                width={16}
                height={16}
                className="mr-2"
              />
              Logout
            </Button>
          </div>
        </div>
      )}

      {/* Overlay to close menu when clicking outside */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsMenuOpen(false)}
        />
      )}
    </div>
  );
};

export default UserProfileMenu;