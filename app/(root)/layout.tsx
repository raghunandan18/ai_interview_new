import Link from 'next/link'
import {ReactNode} from 'react'
import Image from 'next/image'
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/actions/auth.action";
import UserProfileMenu from '@/components/UserProfileMenu';

const RootLayout = async ({children} :{children: ReactNode}) => {
    const user = await getCurrentUser();
    
    if(!user) redirect('/sign-in');

    return (
        <div className = "root-layout">
            <nav className="flex items-center justify-between w-full mb-8">
                <Link href="/" className="flex items-center gap-2">
                <Image src="/logo.svg" alt="logo" height={32} width={38} />
                <h2 className="text-primary-100 font-bold text-lg">PrepAi</h2>                
                </Link>
                
                <UserProfileMenu user={user} />
            </nav>
            {children}
        </div>
    )
}
export default RootLayout
