"use client";

import Image from "next/image";
import { useState } from "react";

export default function UserAvatar({ name, image, className = "size-10" }: {
  name: string;
  image?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const validImage = image && /^(https?:\/\/|\/(?!\/))/.test(image);

  return (
    <span aria-hidden="true" className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#00c8ff]/20 bg-[#00c8ff]/10 font-bold text-cyan-300 ${className}`}>
      {validImage && !failed
        ? <Image src={image} alt="" fill sizes="64px" unoptimized onError={() => setFailed(true)} className="object-cover" />
        : name.slice(0, 1).toUpperCase()}
    </span>
  );
}
