import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Tamil } from "next/font/google";
import { Providers } from "@/components/shared";
import "./styles.css";

const jakarta = Plus_Jakarta_Sans({subsets:["latin"],variable:"--font-jakarta",display:"swap"});
const tamil = Noto_Sans_Tamil({subsets:["tamil"],variable:"--font-tamil",display:"swap"});
export const metadata:Metadata = {title:{default:"Uzhavar Connect",template:"%s | Uzhavar Connect"},description:"Tamil Nadu’s direct farm-to-market workspace."};

export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body className={jakarta.variable+" "+tamil.variable}><Providers>{children}</Providers></body></html>;
}
