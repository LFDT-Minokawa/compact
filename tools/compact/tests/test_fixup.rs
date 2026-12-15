// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// 	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

use crate::common::run_command;
use std::env;
use std::fs;

mod common;

#[test]
fn test_compact_fixup_no_compiler_installed() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_invalid_param() {
    run_command(
        &["fixup", "--invalid-flag"],
        None,
        None,
        Some("./output/fixup/err_invalid_param.txt"),
        &[],
        Some(2),
    );
}

#[test]
fn test_compact_fixup_param_help() {
    run_command(
        &["fixup", "--help"],
        None,
        Some("./output/fixup/std_fixup_help.txt"),
        None,
        &[(
            "[COMPACT_DIR]",
            &format!("{}/.compact", env::var("HOME").unwrap()),
        )],
        None,
    );
}

#[test]
fn test_compact_fixup_param_h() {
    run_command(
        &["fixup", "-h"],
        None,
        Some("./output/fixup/std_fixup_help_short.txt"),
        None,
        &[(
            "[COMPACT_DIR]",
            &format!("{}/.compact", env::var("HOME").unwrap()),
        )],
        None,
    );
}

#[test]
fn test_compact_fixup_param_version() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--version",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_param_v() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "-V",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_param_language_version() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--language-version",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_directory_no_compiler() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            ".",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_multiple_files() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "file1.compact",
            "file2.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_no_compiler_with_directory() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_directory_with_custom_directory() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            ".",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_with_invalid_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--invalid-flag",
        ],
        None,
        None,
        Some("./output/fixup/err_invalid_param.txt"),
        &[],
        Some(2),
    );
}

#[test]
fn test_compact_fixup_multiple_files_with_directory() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "file1.compact",
            "file2.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_update_uint_ranges_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--update-Uint-ranges",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_feature_ledger_10_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--feature-ledger-10",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

/// `compact fixup --feature-ledger-10` passes the flag on to `fixup-compact`,
/// which here is a script that records its arguments and prints the file.
#[cfg(unix)]
#[test]
fn test_compact_fixup_feature_ledger_10_is_forwarded() {
    use std::os::unix::fs::PermissionsExt;

    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    let bin_dir = temp_path.join("bin");
    fs::create_dir_all(&bin_dir).unwrap();
    let fixup_compact = bin_dir.join("fixup-compact");
    let arguments = temp_path.join("arguments");
    fs::write(
        &fixup_compact,
        format!(
            "#!/bin/sh\necho \"$@\" > '{}'\nfor file; do :; done\ncat \"$file\"\n",
            arguments.display()
        ),
    )
    .unwrap();
    fs::set_permissions(&fixup_compact, fs::Permissions::from_mode(0o755)).unwrap();

    let source = temp_path.join("test.compact");
    fs::write(&source, "export circuit f(): [] {}\n").unwrap();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--check",
            "--feature-ledger-10",
            &format!("{}", source.display()),
        ],
        None,
        None,
        None,
        &[],
        Some(0),
    );

    assert_eq!(
        fs::read_to_string(&arguments).unwrap(),
        format!("--feature-ledger-10 {}\n", source.display())
    );
}

/// Installs a `fixup-compact` under `<directory>/bin` that logs each run's
/// arguments to the returned file and appends a line to the file it writes, so
/// a second run on one file shows. It finds its log through $0 and logs with
/// printf, so no path is quoted into it or altered on the way to the log.
#[cfg(unix)]
fn install_logging_fixup_compact(directory: &std::path::Path) -> std::path::PathBuf {
    use std::os::unix::fs::PermissionsExt;

    let bin_dir = directory.join("bin");
    fs::create_dir_all(&bin_dir).unwrap();
    let fixup_compact = bin_dir.join("fixup-compact");
    fs::write(
        &fixup_compact,
        "#!/bin/sh\nprintf '%s\\n' \"$*\" >> \"$(dirname \"$0\")/runs\"\nfor file; do :; done\necho '// fixed' >> \"$file\"\n",
    )
    .unwrap();
    fs::set_permissions(&fixup_compact, fs::Permissions::from_mode(0o755)).unwrap();

    bin_dir.join("runs")
}

/// `compact fixup --update-Uint-ranges` rewrites a file once, though it is named
/// twice and again through its directory.
#[cfg(unix)]
#[test]
fn test_compact_fixup_same_file_named_twice_is_fixed_once() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();
    let runs = install_logging_fixup_compact(temp_path);

    let source_dir = temp_path.join("src");
    fs::create_dir_all(&source_dir).unwrap();
    let source = source_dir.join("test.compact");
    fs::write(&source, "export circuit f(): [] {}\n").unwrap();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--update-Uint-ranges",
            &format!("{}", source.display()),
            &format!("{}", source.display()),
            &format!("{}", source_dir.display()),
        ],
        None,
        None,
        None,
        &[],
        Some(0),
    );

    assert_eq!(
        fs::read_to_string(&runs).unwrap(),
        format!(
            "--update-Uint-ranges {} {}\n",
            source.display(),
            fs::canonicalize(&source).unwrap().display()
        )
    );
    assert_eq!(
        fs::read_to_string(&source).unwrap(),
        "export circuit f(): [] {}\n// fixed\n"
    );
}

/// Two symlinks to one file in another directory: `fixup-compact` reads the first
/// as named, so imports are found beside it, and writes the target once, leaving
/// both symlinks in place.
#[cfg(unix)]
#[test]
fn test_compact_fixup_links_to_one_file_write_the_target_once() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();
    let runs = install_logging_fixup_compact(temp_path);

    let target_dir = temp_path.join("elsewhere");
    fs::create_dir_all(&target_dir).unwrap();
    let target = target_dir.join("test.compact");
    fs::write(&target, "export circuit f(): [] {}\n").unwrap();
    let first = temp_path.join("first.compact");
    let second = temp_path.join("second.compact");
    std::os::unix::fs::symlink(&target, &first).unwrap();
    std::os::unix::fs::symlink(&target, &second).unwrap();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            &format!("{}", first.display()),
            &format!("{}", second.display()),
        ],
        None,
        None,
        None,
        &[],
        Some(0),
    );

    assert_eq!(
        fs::read_to_string(&runs).unwrap(),
        format!(
            "{} {}\n",
            first.display(),
            fs::canonicalize(&target).unwrap().display()
        )
    );
    assert_eq!(
        fs::read_to_string(&target).unwrap(),
        "export circuit f(): [] {}\n// fixed\n"
    );
    for link in [&first, &second] {
        assert!(fs::symlink_metadata(link).unwrap().file_type().is_symlink());
    }
}

#[test]
fn test_compact_fixup_check_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--check",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_check_short_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "-c",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_verbose_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "--verbose",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}

#[test]
fn test_compact_fixup_verbose_short_flag() {
    let temp_dir = tempfile::tempdir().unwrap();
    let temp_path = temp_dir.path();

    run_command(
        &[
            "--directory",
            &format!("{}", temp_path.display()),
            "fixup",
            "-v",
            "test.compact",
        ],
        None,
        None,
        Some("./output/fixup/err_no_compiler_installed.txt"),
        &[],
        Some(1),
    );
}
