// Deeper code-quality and security checks, on top of the normal lint rules.
// Run with:  npm run quality:lint
// These rules only report; they never fail `npm run lint`, `npm run check` or a deploy.
// Everything here runs on this computer. No code is sent anywhere.
import sonarjs from "eslint-plugin-sonarjs";
import security from "eslint-plugin-security";
import baseConfig from "./eslint.config.mjs";

const qualityConfig = [
  ...baseConfig,
  // The same rules SonarQube uses for JavaScript and TypeScript (bugs, code smells, risky patterns).
  sonarjs.configs.recommended,
  // Common security mistakes in Node.js code.
  security.configs.recommended,
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      // Lets rules that need type information see the project's TypeScript types.
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    rules: {
      // Reports almost every obj[key] lookup; too noisy to be useful in typed code.
      "security/detect-object-injection": "off",
      // "TODO" notes are how open questions for the seller are tracked in this project.
      "sonarjs/todo-tag": "off",
    },
  },
  {
    // Tests build their own sample data and repeat strings on purpose.
    files: ["**/*.test.ts", "e2e/**"],
    rules: {
      "sonarjs/no-duplicate-string": "off",
      "sonarjs/no-hardcoded-passwords": "off",
    },
  },
];

export default qualityConfig;
