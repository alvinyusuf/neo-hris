import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "form-control w-full file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-accent file:px-2 file:py-1 file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input }
