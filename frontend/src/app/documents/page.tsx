
import type { Metadata } from "next";
import KnowledgeWorkspace from "@/components/knowledge/KnowledgeWorkspace";

export const metadata: Metadata = {
  title: "ORVYN | Knowledge Workspace",
  description:
    "Manage indexed documents, inspect extracted chunks, and explore your personal knowledge base.",
};

export default function DocumentsPage() {
  return <KnowledgeWorkspace />;
}
