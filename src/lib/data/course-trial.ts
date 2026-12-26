import type { FullCourse, VideoItem } from "@/lib/data/courses-store";

/** How many lessons a signed-in student can watch before enrolling. The server enforces the same number. */
export const TRIAL_LESSONS = 2;

export const trialPath = (slug: string) => `/dashboard/courses/${encodeURIComponent(slug)}/try`;

/** Every lesson, in the order the course player shows them. */
export const lessonsInOrder = (course: FullCourse): VideoItem[] =>
  (course.sections || []).flatMap((s) => [
    ...(s.directVideos || []),
    ...(s.subsections || []).flatMap((sub) => sub.videos || []),
  ]);

/** The lessons that open in the trial: the first two that have a video, plus any marked as a free demo. */
export function trialLessons(course: FullCourse): VideoItem[] {
  const playable = lessonsInOrder(course).filter((v) => v.videoUrl && !v.isLocked);
  return playable.filter((v, i) => i < TRIAL_LESSONS || v.isFreeDemo);
}

/** Some lessons were saved without a name, or with their link typed as the name. */
export const lessonName = (video: VideoItem, index: number) =>
  video.title?.trim() && !/^https?:\/\//i.test(video.title.trim()) ? video.title.trim() : `Lesson ${index + 1}`;
