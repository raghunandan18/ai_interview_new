# AI Interview Practice Platform

## Project Overview
This is a Next.js-based web application designed by Raghu Nandan to help users practice job interviews using AI technology. The platform, called PrepAi, offers automated interview practice sessions with instant feedback.

## Tech Stack

### Core Technologies
- **Framework**: Next.js 15.4.6
- **Frontend**: React 19.1.0
- **Styling**: Tailwind CSS
- **Authentication**: Firebase
- **Form Handling**: React Hook Form with Zod validation
- **UI Components**: Radix UI
- **Date Handling**: Day.js
- **AI Integration**: @vapi-ai/web, @ai-sdk/google

## Project Structure

### Key Directories
```
├── app/
│   ├── (auth)/           # Authentication related pages
│   ├── (root)/           # Main application pages
│   └── api/              # API routes
├── components/           # Reusable UI components
├── firebase/             # Firebase configuration
├── lib/                  # Utility functions and actions
└── public/              # Static assets
```

### Main Features

1. **Authentication System**
   - User registration and login
   - Firebase integration for secure authentication
   - Protected routes and layouts

2. **Interview System**
   - Multiple interview types (Behavioral, Technical, Mixed)
   - AI-powered interview sessions
   - Real-time feedback and scoring
   - Interview history tracking

3. **User Dashboard**
   - Personal interview history
   - Available interview sessions
   - Performance tracking

### Key Components

1. **AuthForm**
   - Handles user registration and login
   - Form validation using Zod
   - Firebase authentication integration

2. **Home Page**
   - User-specific interview history
   - Available interview sessions
   - Quick access to start new interviews

## Development

### Scripts
- `npm run dev` - Start development server with Turbopack
- `npm run build` - Build production application
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Development Features
- TypeScript support
- ESLint configuration
- Tailwind CSS with animations
- Next.js App Router
- Server-side rendering

## UI/UX Features
- Responsive design
- Modern UI components
- Toast notifications
- Dynamic interview cards
- Custom icons and images
- Theme customization support