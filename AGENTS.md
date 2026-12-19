# Project code guidelines

Apply these principles to all code in this repository:

- Favor readability over compactness. Use descriptive names, clear control flow,
  and enough space and structure for a reader to understand the code easily.
- Follow the clean code principles described in Robert C. Martin's *Clean Code:
  A Handbook of Agile Software Craftsmanship*. Keep functions focused, avoid
  unnecessary duplication, and make intent explicit without overengineering.
- Preserve existing behavior and visual design when refactoring, and run the
  relevant checks described in CONTRIBUTING.md.

## Privacy by design

These rules also apply to AI-generated contributions and preview deployments.
Keep educational processing client-side and use synthetic examples. Do not add
tracking, analytics, advertising, fingerprinting, external runtime assets,
accounts, or transmission of user content without project approval. Prefer
transient state; optional persistent storage must be off by default and must
not be accessed before the user requests it. Use application-specific keys,
provide deletion controls for user data, and never clear origin-wide storage.
Document storage and intentional network requests, review integrated tools,
and update the central privacy statement whenever relevant behavior changes.

## GUI Development Guidelines

Visual quality and usability are first-class requirements,
not optional refinements.

A functionally correct GUI is not sufficient to consider
a task complete.

When implementing or modifying a GUI:

- Consider the overall visual composition before implementing
  individual components.
- Maintain consistent spacing, alignment, typography and sizing.
- Establish a clear visual hierarchy.
- Group related controls logically and visually.
- Avoid unnecessary borders, cards and decorative elements.
- Avoid excessive whitespace and unnecessarily large controls.
- Preserve the existing application's visual language.
- Consider the user's typical workflow and interaction patterns.
- Prefer reusable components and centralized design tokens.

### Visual validation

Whenever technically possible:

1. Run the application.
2. Capture and inspect screenshots of the affected views.
3. Evaluate the interface from a user's perspective.
4. Identify visual inconsistencies, awkward positioning,
   disproportionate elements and alignment issues.
5. Refine the implementation before completing the task.

Successful compilation and passing functional tests alone
do not constitute successful GUI implementation.