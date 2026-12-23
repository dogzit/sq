import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { createTask, toggleTaskStatus, deleteTask } from "../api/actions/tasks";
import { notFound } from "next/navigation";
import { Trash2, CheckCircle2, Circle } from "lucide-react";

export default async function TeamTasksPage() {
    const user = await getCurrentUser();
    if (!user?.isAdmin) notFound();

    // DB-ээс бүх ажлыг татаж ирнэ
    const tasks = await prisma.task.findMany({
        orderBy: { createdAt: "desc" },
    });

    return (
        <div className="p-6 max-w-5xl mx-auto min-h-screen bg-background text-foreground transition-colors duration-200">

            {/* Header */}
            <div className="flex justify-between items-center mb-8 border-b pb-4 border-muted">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">SideQuest Development Roadmap</h1>
                    <p className="text-muted-foreground mt-1">Багийн хамтын ажиллагаа болон даалгавар хуваарилалт</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                {/* ЗҮҮН ТАЛ: Шинэ ажил нэмэх Form */}
                <div className="md:col-span-1 bg-card p-5 rounded-xl border border-border shadow-sm h-fit">
                    <h2 className="text-lg font-semibold mb-4 text-card-foreground">Шинэ ажил үүсгэх</h2>
                    <form action={createTask} className="space-y-4">
                        <div>
                            <label className="text-xs font-medium text-muted-foreground block mb-1">Ажлын нэр</label>
                            <input
                                type="text"
                                name="title"
                                required
                                placeholder="Жишээ нь: Email Auth backend холбох"
                                className="w-full p-2 text-sm rounded-lg border border-input bg-transparent focus:ring-2 focus:ring-primary outline-none"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-medium text-muted-foreground block mb-1">Хариуцах хүн</label>
                            <select
                                name="assignee"
                                required
                                className="w-full p-2 text-sm rounded-lg border border-input bg-background text-foreground focus:ring-2 focus:ring-primary outline-none"
                            >
                                <option value="Zoloo">Zoloo</option>
                                <option value="Kenomu">Kenomu</option>
                                <option value="Claude Agent">Claude Agent</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-xs font-medium text-muted-foreground block mb-1">Тайлбар (Заавал биш)</label>
                            <textarea
                                name="description"
                                placeholder="Нэмэлт мэдээлэл..."
                                rows={3}
                                className="w-full p-2 text-sm rounded-lg border border-input bg-transparent focus:ring-2 focus:ring-primary outline-none"
                            />
                        </div>

                        <button
                            type="submit"
                            className="w-full bg-primary text-primary-foreground text-sm font-medium p-2.5 rounded-lg hover:bg-primary/90 transition-all shadow-sm"
                        >
                            Ажил нэмэх +
                        </button>
                    </form>
                </div>

                {/* БАРУУН ТАЛ: Ажлын жагсаалт (Checkbox / Toggle систем) */}
                <div className="md:col-span-2 space-y-4">
                    <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        Нийт ажлууд
                        <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-normal">
                            {tasks.length}
                        </span>
                    </h2>

                    {tasks.length === 0 ? (
                        <div className="text-center p-12 border border-dashed rounded-xl text-muted-foreground text-sm">
                            Одоогоор хуваарилсан ажил байхгүй байна.
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {tasks.map((task) => {
                                const isDone = task.status === "DONE";
                                return (
                                    <div
                                        key={task.id}
                                        className={`flex items-start justify-between p-4 rounded-xl border transition-all ${isDone
                                                ? "bg-muted/40 border-muted opacity-70"
                                                : "bg-card border-border hover:border-muted-foreground/30 shadow-sm"
                                            }`}
                                    >
                                        <div className="flex items-start gap-3 flex-1 mr-4">
                                            {/* Checkbox шиг ажиллах Toggle товч */}
                                            <form action={toggleTaskStatus.bind(null, task.id, task.status)} className="mt-0.5">
                                                <button type="submit" className="text-muted-foreground hover:text-primary transition-colors focus:outline-none">
                                                    {isDone ? (
                                                        <CheckCircle2 className="w-5 h-5 text-green-500 fill-green-500/10" />
                                                    ) : (
                                                        <Circle className="w-5 h-5" />
                                                    )}
                                                </button>
                                            </form>

                                            {/* Текстүүд */}
                                            <div className="space-y-0.5">
                                                <h3 className={`text-sm font-medium ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                                    {task.title}
                                                </h3>
                                                {task.description && (
                                                    <p className="text-xs text-muted-foreground line-clamp-2">{task.description}</p>
                                                )}
                                                <div className="pt-1">
                                                    <span className="inline-flex items-center text-[11px] font-medium bg-secondary text-secondary-foreground px-2 py-0.5 rounded-md border border-border">
                                                        @{task.assignee}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Устгах товч */}
                                        <form action={deleteTask.bind(null, task.id)}>
                                            <button
                                                type="submit"
                                                className="text-muted-foreground hover:text-destructive p-1 rounded-md hover:bg-muted transition-colors"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </form>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}