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
