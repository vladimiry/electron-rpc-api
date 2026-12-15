// @ts-check
import {defineConfig} from "eslint/config";
import {configs as typescriptEslintConfigs} from "typescript-eslint";

import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";

export default defineConfig(
    {
        ignores: ["node_modules/**", "lib/**", "example/**"],
    },
    {
        files: ["**/*.{js,mjs,ts}"],
        plugins: {
            "@stylistic": stylistic,
        },
        extends: [
            js.configs.recommended,
            typescriptEslintConfigs.recommended,
        ],
    },
);
