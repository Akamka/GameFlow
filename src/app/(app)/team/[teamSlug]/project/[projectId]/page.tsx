import { redirect } from "next/navigation";

export default function ProjectRootPage({
  params,
}: {
  params: { teamSlug: string; projectId: string };
}) {
  redirect(`/team/${params.teamSlug}/project/${params.projectId}/dashboard`);
}

