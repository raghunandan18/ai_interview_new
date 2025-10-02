import Link from "next/link";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/actions/auth.action";

async function Home() {
  const user = await getCurrentUser();

  return (
    <>
      <section className="card-cta">
        <div className="flex flex-col gap-6 max-w-lg">
          <h2>Raghu Nandan's AI Interview Practice Platform</h2>
          <p className="text-lg">
            Practice real interview questions & get instant feedback from Raghu Nandan's AI
          </p>

          <Button asChild className="btn-primary max-sm:w-full">
            <Link href="/interview">Start an Interview</Link>
          </Button>
        </div>

        <Image
          src="/robot.png"
          alt="robo-dude"
          width={450}
          height={450}
          className="max-sm:hidden"
          
        />
      </section>
    </>
  );
}

export default Home;