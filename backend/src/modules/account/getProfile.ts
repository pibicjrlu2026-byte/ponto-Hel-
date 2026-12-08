import type { Profile, ProfileRepository } from "./ports.js";

export class GetProfile {
  constructor(private readonly profiles: ProfileRepository) {}

  async execute(uid: string): Promise<Profile | null> {
    return this.profiles.get(uid);
  }
}
