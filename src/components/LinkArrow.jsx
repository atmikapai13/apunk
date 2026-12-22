import { ArrowUpRight } from 'lucide-react'

// The one diagonal "opens a page" arrow used everywhere. It's sized in em (1.03em = the 40px arrow
// next to the 39px carousel title), so it scales with the text beside it and always looks the same.
export default function LinkArrow(props) {
  return <ArrowUpRight size="1.03em" strokeWidth={1.4} {...props} />
}
