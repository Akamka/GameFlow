const { PrismaClient, NotificationType, TaskStatus } = require("@prisma/client");

const prisma = new PrismaClient();

const DAY_MS = 24 * 60 * 60 * 1000;

async function shouldNotify({ userId, taskId, type, since }) {
  const existing = await prisma.notification.findFirst({
    where: {
      userId,
      type,
      createdAt: { gte: since },
      payload: { path: ["taskId"], equals: taskId },
    },
    select: { id: true },
  });
  return !existing;
}

async function run() {
  const now = new Date();
  const soonLimit = new Date(now.getTime() + 3 * DAY_MS);
  const since = new Date(now.getTime() - DAY_MS);

  const tasks = await prisma.task.findMany({
    where: {
      status: { not: TaskStatus.DONE },
      dueDate: { not: null, lte: soonLimit },
      assigneeId: { not: null },
    },
    select: {
      id: true,
      title: true,
      dueDate: true,
      projectId: true,
      assigneeId: true,
    },
  });

  let created = 0;
  for (const task of tasks) {
    if (!task.assigneeId || !task.dueDate) continue;
    const isOverdue = task.dueDate.getTime() < now.getTime();
    const type = isOverdue
      ? NotificationType.OVERDUE
      : NotificationType.DUE_SOON;
    const ok = await shouldNotify({
      userId: task.assigneeId,
      taskId: task.id,
      type,
      since,
    });
    if (!ok) continue;

    await prisma.notification.create({
      data: {
        userId: task.assigneeId,
        type,
        payload: {
          projectId: task.projectId,
          taskId: task.id,
          title: task.title,
          dueDate: task.dueDate.toISOString(),
          actorName: "System",
          actorRole: "System",
        },
      },
    });
    created += 1;
  }

  console.log(`Notifications created: ${created}`);
}

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
