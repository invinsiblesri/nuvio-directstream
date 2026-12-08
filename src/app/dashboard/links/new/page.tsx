import type { Metadata } from "next";
import { LinkComposer } from "@/components/link-composer";

export const metadata: Metadata = {
  title: "Add a link",
};

export default function NewLinkPage() {
  return <LinkComposer />;
}
