export default {
    extensions: ["js", "ts"],
    files: [
        "./test/**/*.{spec,test}.{ts,js}",
    ],
    nodeArguments: [
        "--import=tsx/esm",
    ],
    verbose: true,
};
