import { describe, expect, it } from "vitest";
import {
  MAX_RESPONSIBILITIES_PER_EXPERIENCE,
  MAX_SELECTED_ITEMS,
  SELECTION_LIMITS,
} from "../constants/resumeBuilderConstants";
import {
  canGenerate,
  getGenerateBlockedReason,
  getResponsibilityLimitError,
} from "./resumeSelectionHelpers";
import type {
  ExperienceItem,
  SkillItem,
  TitleItem,
  UserResumeDetailsResponse,
} from "../types/resumeApiTypes";

const experience = (
  id: string,
  jobTitle: string,
  responsibilityCount: number,
): ExperienceItem => ({
  id,
  company: "Acme",
  jobTitle,
  startDate: "2020-01-01",
  endDate: "2021-01-01",
  responsibilities: Array.from({ length: responsibilityCount }, (_, i) => `Duty ${i + 1}`),
});

const resumeWith = (...items: ExperienceItem[]): UserResumeDetailsResponse => ({
  name: "Test Person",
  email: "test@example.com",
  phoneNumber: "0123456789",
  title: [],
  summaries: [],
  skills: [],
  socials: [],
  experience: items,
  education: [],
  certification: [],
});

describe("getResponsibilityLimitError", () => {
  const limit = MAX_RESPONSIBILITIES_PER_EXPERIENCE;

  it("is null when every selected experience is within the limit", () => {
    const data = resumeWith(experience("a", "Engineer", limit));
    expect(getResponsibilityLimitError(new Set(["a"]), data)).toBeNull();
  });

  it("names the selected experience that has too many responsibilities", () => {
    const data = resumeWith(experience("a", "Many duties", limit + 1));
    const message = getResponsibilityLimitError(new Set(["a"]), data);

    expect(message).toContain(`at most ${limit} responsibilities`);
    expect(message).toContain('"Many duties"');
    expect(message).toContain(`has ${limit + 1}`);
  });

  it("ignores an experience that is not selected", () => {
    const data = resumeWith(experience("a", "Many duties", limit + 1));
    expect(getResponsibilityLimitError(new Set(), data)).toBeNull();
  });

  it("is null before the resume data has loaded", () => {
    expect(getResponsibilityLimitError(new Set(["a"]), null)).toBeNull();
  });
});

const skills = (count: number): SkillItem[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `skill-${i}`,
    skill: `Skill ${i}`,
    skillLevel: "Expert",
  }));

const titles = (count: number): TitleItem[] =>
  Array.from({ length: count }, (_, i) => ({ id: `title-${i}`, title: `Title ${i}` }));

const resumeWithItems = (
  items: Partial<UserResumeDetailsResponse>,
): UserResumeDetailsResponse => ({ ...resumeWith(), ...items });

const idsOf = (...lists: { id: string }[][]) =>
  new Set(lists.flat().map((item) => item.id));

const titleLimitMessage = SELECTION_LIMITS.find((limit) => limit.section === "title")!.message;

describe("getGenerateBlockedReason", () => {
  it("is null when the selection is within every limit", () => {
    const data = resumeWithItems({ skills: skills(MAX_SELECTED_ITEMS - 1), title: titles(1) });
    expect(getGenerateBlockedReason(idsOf(data.skills, data.title), data)).toBeNull();
  });

  it("is null when nothing is selected", () => {
    expect(getGenerateBlockedReason(new Set(), resumeWithItems({ skills: skills(3) }))).toBeNull();
  });

  it("says how many items to deselect when one item is over the total limit", () => {
    const data = resumeWithItems({ skills: skills(MAX_SELECTED_ITEMS + 1) });

    expect(getGenerateBlockedReason(idsOf(data.skills), data)).toBe(
      `A resume can have at most ${MAX_SELECTED_ITEMS} items. Deselect 1 item to generate it.`,
    );
  });

  it("uses the plural when several items are over the total limit", () => {
    const data = resumeWithItems({ skills: skills(MAX_SELECTED_ITEMS + 3) });

    expect(getGenerateBlockedReason(idsOf(data.skills), data)).toContain("Deselect 3 items");
  });

  it("gives the section's own message when a section limit is exceeded", () => {
    const data = resumeWithItems({ title: titles(2) });

    expect(getGenerateBlockedReason(idsOf(data.title), data)).toBe(titleLimitMessage);
  });
});

describe("canGenerate", () => {
  it("is false when nothing is selected", () => {
    expect(canGenerate(new Set(), resumeWithItems({ skills: skills(1) }))).toBe(false);
  });

  it("is true when the selection is within every limit", () => {
    const data = resumeWithItems({ skills: skills(MAX_SELECTED_ITEMS) });
    expect(canGenerate(idsOf(data.skills), data)).toBe(true);
  });

  it("is false whenever there is a reason to block Generate", () => {
    const overTotal = resumeWithItems({ skills: skills(MAX_SELECTED_ITEMS + 1) });
    const overSection = resumeWithItems({ title: titles(2) });

    expect(canGenerate(idsOf(overTotal.skills), overTotal)).toBe(false);
    expect(canGenerate(idsOf(overSection.title), overSection)).toBe(false);
  });
});
