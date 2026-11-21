# How IntelliJ IDEA helped verify Dry Run

Our hardest product rule was deciding when the map could call a lane clear. With a defender missing from a historical snapshot, a blank lane can look safe even though the data cannot support that decision.

An AI coding assistant invoked IntelliJ IDEA Ultimate's built-in MCP tools. The developer configured the Python interpreter, and the assistant used the IDE integration to run the actual pytest configuration and pause inside the Python exposure function. In the regression case where all five defenders were unobserved, the debugger showed no positive encounter and an incomplete observation mask. The returned state was unknown. That inspection connected the rule shown to coaches with the mask used by the engine.

The IDE test tree also revealed that Vitest was collecting browser-only Playwright specs. The team corrected discovery and reran Vitest inside IDEA. All 13 tests at that milestone passed. IDEA inspections identified a missing Python package initializer, and the team replaced a machine-specific interpreter path with the module SDK in the shared run configurations.

The detailed session log records the debugger variables, test configurations and related commits. This case study credits the IntelliJ workflow actually used. [Session evidence](../JETBRAINS.md)

For release, the assistant added a shared offline-demo configuration. It asked the running IDE to inspect the main TypeScript UI and Python ingestion CLI, then launched the configuration inside IDEA. Both errors-only inspections returned zero errors. IDEA reported exit code 0 for the build. The resulting HTML opened from disk with networking disabled in a separate browser test. We can identify which artifact the IDE produced without estimating hours saved.
