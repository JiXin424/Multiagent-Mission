import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { BashTool, ReadTool, WriteTool, EditTool } from "../src/agents/tools.js";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("Tools", () => {
  let workdir: string;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-tools-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
  });

  afterEach(() => { rmSync(workdir, { recursive: true, force: true }); });

  describe("BashTool", () => {
    it("executes command and returns output", async () => {
      const tool = new BashTool(workdir);
      const result = await tool.execute({ command: "echo hello" });
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain("hello");
    });

    it("rejects denied commands", async () => {
      const tool = new BashTool(workdir);
      await expect(tool.execute({ command: "rm -rf /" })).rejects.toThrow(/denied/);
    });
  });

  describe("ReadTool", () => {
    it("reads file content", async () => {
      writeFileSync(join(workdir, "test.txt"), "hello world");
      const tool = new ReadTool(workdir);
      const result = await tool.execute({ file_path: join(workdir, "test.txt") });
      expect(result).toContain("hello world");
    });

    it("rejects paths outside workdir", async () => {
      const tool = new ReadTool(workdir);
      await expect(tool.execute({ file_path: "/etc/passwd" })).rejects.toThrow(/outside/);
    });
  });

  describe("WriteTool", () => {
    it("writes file content", async () => {
      const tool = new WriteTool(workdir);
      await tool.execute({ file_path: join(workdir, "out.txt"), content: "written" });
      expect(readFileSync(join(workdir, "out.txt"), "utf-8")).toBe("written");
    });

    it("rejects paths outside workdir", async () => {
      const tool = new WriteTool(workdir);
      await expect(tool.execute({ file_path: "/tmp/evil.txt", content: "bad" })).rejects.toThrow(/outside/);
    });
  });

  describe("EditTool", () => {
    it("edits file with string replacement", async () => {
      writeFileSync(join(workdir, "edit.txt"), "hello world");
      const tool = new EditTool(workdir);
      await tool.execute({ file_path: join(workdir, "edit.txt"), old_string: "hello", new_string: "goodbye" });
      expect(readFileSync(join(workdir, "edit.txt"), "utf-8")).toBe("goodbye world");
    });

    it("throws when old_string not found", async () => {
      writeFileSync(join(workdir, "edit.txt"), "hello");
      const tool = new EditTool(workdir);
      await expect(tool.execute({ file_path: join(workdir, "edit.txt"), old_string: "missing", new_string: "x" })).rejects.toThrow(/not found/);
    });
  });
});
