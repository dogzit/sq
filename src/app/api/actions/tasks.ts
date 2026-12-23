"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { TaskStatus } from "@/generated/prisma/client";

// Server actions are public endpoints, so each one checks the caller itself.
async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user?.isAdmin) throw new Error("Хандах эрхгүй байна");
}

// 1. Шинэ ажил нэмэх
export async function createTask(formData: FormData) {
  await requireAdmin();

  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const title = text("title");
  const assignee = text("assignee");
  const description = text("description") || null;

  if (!title || !assignee) return;

  await prisma.task.create({
    data: { title, assignee, description, status: "TODO" },
  });

  revalidatePath("/team-tasks");
}

// 2. Статус өөрчлөх (Checkbox / Toggle)
export async function toggleTaskStatus(id: string, currentStatus: TaskStatus) {
  await requireAdmin();

  const nextStatus: TaskStatus = currentStatus === "DONE" ? "TODO" : "DONE";

  await prisma.task.update({
    where: { id },
    data: { status: nextStatus },
  });

  revalidatePath("/team-tasks");
}

// 3. Ажил устгах
export async function deleteTask(id: string) {
  await requireAdmin();

  await prisma.task.delete({
    where: { id },
  });

  revalidatePath("/team-tasks");
}
