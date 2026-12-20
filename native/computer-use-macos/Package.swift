// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "LanyComputerUseMacOS",
    platforms: [
        // Keep equal to MACOS_DEPLOYMENT_TARGET, the helper's LSMinimumSystemVersion (#20418).
        .macOS("13.4")
    ],
    products: [
        .library(
            name: "LanyComputerUseMacOSCore",
            targets: ["LanyComputerUseMacOSCore"]
        ),
        .executable(
            name: "lany-computer-use-macos",
            targets: ["LanyComputerUseMacOS"]
        )
    ],
    targets: [
        .target(
            name: "LanyComputerUseMacOSCore",
            path: "Sources/LanyComputerUseMacOSCore"
        ),
        .executableTarget(
            name: "LanyComputerUseMacOS",
            dependencies: ["LanyComputerUseMacOSCore"],
            path: "Sources/LanyComputerUseMacOS"
        ),
        .testTarget(
            name: "LanyComputerUseMacOSTests",
            dependencies: ["LanyComputerUseMacOSCore"],
            path: "Tests/LanyComputerUseMacOSTests"
        )
    ]
)
