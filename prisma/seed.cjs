const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const team = await prisma.team.upsert({
    where: { slug: "demo" },
    update: {},
    create: {
      name: "Studio Quest",
      slug: "demo",
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: "maya@studio.quest" },
    update: {},
    create: {
      email: "maya@studio.quest",
      name: "Maya",
    },
  });

  const drew = await prisma.user.upsert({
    where: { email: "drew@studio.quest" },
    update: {},
    create: {
      email: "drew@studio.quest",
      name: "Drew",
    },
  });

  const kai = await prisma.user.upsert({
    where: { email: "kai@studio.quest" },
    update: {},
    create: {
      email: "kai@studio.quest",
      name: "Kai",
    },
  });

  await prisma.teamMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: maya.id } },
    update: {},
    create: { teamId: team.id, userId: maya.id, role: "OWNER" },
  });

  await prisma.teamMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: drew.id } },
    update: {},
    create: { teamId: team.id, userId: drew.id, role: "MEMBER" },
  });

  await prisma.teamMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: kai.id } },
    update: {},
    create: { teamId: team.id, userId: kai.id, role: "MEMBER" },
  });

  let project = await prisma.project.findFirst({
    where: { teamId: team.id, name: "Skyline Drift" },
  });

  if (!project) {
    project = await prisma.project.create({
      data: {
        teamId: team.id,
        name: "Skyline Drift",
        description: "Neon racing RPG with co-op narrative.",
        status: "ACTIVE",
        defaultSprintLength: 14,
      },
    });
  }

  let milestone = await prisma.milestone.findFirst({
    where: { projectId: project.id, name: "Alpha" },
  });

  if (!milestone) {
    milestone = await prisma.milestone.create({
      data: {
        projectId: project.id,
        name: "Alpha",
        startDate: new Date(Date.now() - 7 * 86400000),
        dueDate: new Date(Date.now() + 14 * 86400000),
      },
    });
  }

  let sprint = await prisma.sprint.findFirst({
    where: { projectId: project.id, name: "Sprint 5" },
  });

  if (!sprint) {
    sprint = await prisma.sprint.create({
      data: {
        projectId: project.id,
        name: "Sprint 5",
        startDate: new Date(Date.now() - 2 * 86400000),
        endDate: new Date(Date.now() + 12 * 86400000),
        goal: "Polish and performance stability.",
      },
    });
  }

  let epic = await prisma.epic.findFirst({
    where: { projectId: project.id, name: "Core Loop" },
  });

  if (!epic) {
    epic = await prisma.epic.create({
      data: {
        projectId: project.id,
        milestoneId: milestone.id,
        name: "Core Loop",
        color: "#ffb347",
        description: "Combat, traversal, and rewards.",
        ownerId: maya.id,
      },
    });
  }

  const existingTask = await prisma.task.findFirst({
    where: { projectId: project.id },
  });

  if (!existingTask) {
    await prisma.task.createMany({
      data: [
        {
          projectId: project.id,
          epicId: epic.id,
          milestoneId: milestone.id,
          sprintId: sprint.id,
          title: "Combat AI tuning",
          description: "Balance aggression curves and cooldown pacing.",
          priority: "P1",
          status: "IN_PROGRESS",
          assigneeId: maya.id,
          reporterId: drew.id,
          dueDate: new Date(Date.now() + 3 * 86400000),
        },
        {
          projectId: project.id,
          epicId: epic.id,
          milestoneId: milestone.id,
          sprintId: sprint.id,
          title: "UI inventory polish",
          description: "Refine grid layout and tooltip interactions.",
          priority: "P2",
          status: "REVIEW",
          assigneeId: kai.id,
          reporterId: maya.id,
          dueDate: new Date(Date.now() + 5 * 86400000),
        },
        {
          projectId: project.id,
          epicId: epic.id,
          milestoneId: milestone.id,
          sprintId: sprint.id,
          title: "Narrative beats review",
          description: "Finalize mission arc pacing.",
          priority: "P3",
          status: "TODO",
          assigneeId: drew.id,
          reporterId: maya.id,
          dueDate: new Date(Date.now() + 7 * 86400000),
        },
        {
          projectId: project.id,
          epicId: epic.id,
          milestoneId: milestone.id,
          sprintId: sprint.id,
          title: "Performance spikes audit",
          description: "Profile streaming bottlenecks across zones.",
          priority: "P0",
          status: "BLOCKED",
          assigneeId: maya.id,
          reporterId: kai.id,
          dueDate: new Date(Date.now() + 2 * 86400000),
        },
        {
          projectId: project.id,
          epicId: epic.id,
          milestoneId: milestone.id,
          sprintId: sprint.id,
          title: "Launch trailer checklist",
          description: "Confirm footage locks and subtitle pass.",
          priority: "P2",
          status: "BACKLOG",
          assigneeId: drew.id,
          reporterId: maya.id,
        },
      ],
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
