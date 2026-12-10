// Runs before every test file (see vitest.config.mts).
//
// Tests must never call the real Anthropic or Supabase services: that would cost money, need
// secret keys, and make results depend on the network. So both libraries are replaced here with
// fakes that fail loudly if a test uses them without setting up its own fake first. CI
// (.github/workflows/test.yml) runs with no secrets, and this keeps it that way.
//
// A test file that needs one of them calls vi.mock itself; its fake replaces this one.
import { vi } from "vitest";

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    constructor() {
      throw new Error(
        "A test tried to create a real Anthropic client. Mock @anthropic-ai/sdk in that test file.",
      );
    }
  },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    throw new Error(
      "A test tried to create a real Supabase client. Mock @supabase/supabase-js in that test file.",
    );
  },
}));
