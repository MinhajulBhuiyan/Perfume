import * as React from "react"
import { cn } from "cn"

/** The round close button used by the dialog and the sheet. */
function Button({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      data-slot="button"
      className={cn("icon-btn [&_svg]:size-5", className)}
      {...props}
    />
  )
}

export { Button }
