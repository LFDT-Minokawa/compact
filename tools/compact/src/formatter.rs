// This file is part of Compact.
// Copyright (C) 2025 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//  	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

use std::{
    collections::HashSet,
    path::{Path, PathBuf},
    process::Stdio,
};

use anyhow::{Context as _, Result};
use console::{Color, style};
use similar::{ChangeTag, TextDiff};

#[derive(Debug)]
pub enum FormatStatus {
    Error,
    Success,
    Warn,
    Diff(String),
}

pub async fn format_file(
    bin: &Path,
    check: bool,
    file: FileToProcess,
) -> Result<(PathBuf, &'static str, FormatStatus)> {
    let FileToProcess { path, destination } = file;
    let original_file = tokio::fs::read_to_string(&path)
        .await
        .context("reading original source file for comparison")?;

    let args = if check {
        vec![&path]
    } else {
        vec![&path, &destination]
    };

    let mut cmd = tokio::process::Command::new(bin);
    let output = cmd
        .args(args)
        .stdout(Stdio::piped())
        .output()
        .await
        .context("Failed to spawn format-compact command")?;

    let command_success = output.status.success();

    if !command_success {
        return Ok((path, "failed", FormatStatus::Error));
    }

    let formatted_output = if check {
        String::from_utf8(output.stdout).context("reading formatter output")?
    } else {
        tokio::fs::read_to_string(&destination)
            .await
            .context("reading source file after format")?
    };

    if formatted_output != original_file {
        if check {
            let comparison = diff_file(&original_file, &formatted_output);
            Ok((path, "", FormatStatus::Diff(comparison)))
        } else {
            Ok((path, "formatted", FormatStatus::Success))
        }
    } else {
        Ok((path, "unchanged", FormatStatus::Warn))
    }
}

/// A file for format-compact or fixup-compact: read from `path`, as it was named,
/// so imports are found beside that name, and written to `destination`, the file
/// that name resolves to.
///
/// The backends replace the file they write rather than writing into it, so
/// writing to a symlink would replace the symlink and leave its target as it was.
#[derive(Debug, PartialEq)]
pub struct FileToProcess {
    pub path: PathBuf,
    pub destination: PathBuf,
}

/// The `.compact` files `paths` name, each once, so no two concurrent processes
/// rewrite the same file. Names match when they resolve to the same path, and the
/// first name given is the one read; a path that cannot be resolved matches only
/// itself and is written in place. Hard links resolve to different paths, so each
/// is processed.
pub fn files_to_process(paths: &[String]) -> Vec<FileToProcess> {
    let mut seen = HashSet::new();
    let mut files = Vec::new();

    for path in paths.iter().map(PathBuf::from) {
        let found: Vec<PathBuf> = if path.is_dir() {
            compact_files_excluding_gitignore(&path).collect()
        } else {
            vec![path]
        };

        for file in found {
            let destination = std::fs::canonicalize(&file).unwrap_or_else(|_| file.clone());

            if seen.insert(destination.clone()) {
                files.push(FileToProcess {
                    path: file,
                    destination,
                });
            }
        }
    }

    files
}

pub fn compact_files_excluding_gitignore(dir: &Path) -> impl Iterator<Item = PathBuf> + '_ {
    ignore::WalkBuilder::new(dir)
        .follow_links(true)
        .require_git(false)
        .build()
        .filter_map(Result::ok)
        .filter(|e| e.file_type().map(|t| t.is_file()).unwrap_or(false))
        .map(ignore::DirEntry::into_path)
        .filter(move |d| d.extension().map(|e| e == "compact").unwrap_or_default())
}

pub fn diff_file(original: &str, formatted: &str) -> String {
    let diff = TextDiff::from_lines(original, formatted);
    let mut result = String::new();

    for (i, group) in diff.grouped_ops(3).iter().enumerate() {
        if i > 0 {
            result.push_str(&format!("{}\n", style("---").dim()));
        }

        for op in group {
            for change in diff.iter_changes(op) {
                let (sign, color, line_no) = match change.tag() {
                    ChangeTag::Delete => ("-", Color::Magenta, change.old_index()),
                    ChangeTag::Insert => ("+", Color::Cyan, change.new_index()),
                    ChangeTag::Equal => (" ", Color::White, change.old_index()),
                };

                if let Some(line_no) = line_no {
                    result.push_str(&format!(
                        "{}",
                        style(format!(
                            "{}{:4} | {}{}",
                            sign,
                            line_no + 1,
                            sign,
                            change.value()
                        ))
                        .fg(color)
                    ));
                }
            }
        }
    }

    result
}

#[cfg(test)]
mod tests {
    use super::{FileToProcess, files_to_process};
    use std::path::{Path, PathBuf};

    fn arg(path: &Path) -> String {
        path.display().to_string()
    }

    /// Read from `path` and written to the file it resolves to.
    fn named(path: &Path) -> FileToProcess {
        FileToProcess {
            path: path.to_path_buf(),
            destination: std::fs::canonicalize(path).expect("resolve"),
        }
    }

    #[test]
    fn a_file_named_twice_is_processed_once() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let file = dir.path().join("a.compact");
        std::fs::write(&file, "").expect("write");

        assert_eq!(
            files_to_process(&[arg(&file), arg(&file)]),
            vec![named(&file)]
        );
    }

    #[test]
    fn a_file_named_and_found_under_a_directory_is_processed_once() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let file = dir.path().join("a.compact");
        std::fs::write(&file, "").expect("write");

        assert_eq!(
            files_to_process(&[arg(&file), arg(dir.path())]),
            vec![named(&file)]
        );
    }

    #[test]
    fn overlapping_directories_name_each_file_once() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let sub = dir.path().join("sub");
        std::fs::create_dir(&sub).expect("mkdir");
        let top = dir.path().join("a.compact");
        let nested = sub.join("b.compact");
        std::fs::write(&top, "").expect("write");
        std::fs::write(&nested, "").expect("write");

        let mut files: Vec<PathBuf> = files_to_process(&[arg(dir.path()), arg(&sub)])
            .into_iter()
            .map(|file| file.path)
            .collect();
        files.sort();
        assert_eq!(files, vec![top, nested]);
    }

    #[cfg(unix)]
    #[test]
    fn a_file_named_directly_and_through_a_link_is_processed_once() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let file = dir.path().join("a.compact");
        let link = dir.path().join("link.compact");
        std::fs::write(&file, "").expect("write");
        std::os::unix::fs::symlink(&file, &link).expect("symlink");

        assert_eq!(
            files_to_process(&[arg(&file), arg(&link)]),
            vec![named(&file)]
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_link_is_read_as_named_and_written_to_its_target() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let target_dir = dir.path().join("elsewhere");
        std::fs::create_dir(&target_dir).expect("mkdir");
        let file = target_dir.join("a.compact");
        let link = dir.path().join("link.compact");
        std::fs::write(&file, "").expect("write");
        std::os::unix::fs::symlink(&file, &link).expect("symlink");

        assert_eq!(
            files_to_process(&[arg(&link), arg(&file)]),
            vec![FileToProcess {
                path: link,
                destination: std::fs::canonicalize(&file).expect("resolve"),
            }]
        );
    }

    #[cfg(unix)]
    #[test]
    fn two_links_to_one_file_write_it_once() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let file = dir.path().join("a.compact");
        let first = dir.path().join("first.compact");
        let second = dir.path().join("second.compact");
        std::fs::write(&file, "").expect("write");
        std::os::unix::fs::symlink(&file, &first).expect("symlink");
        std::os::unix::fs::symlink(&file, &second).expect("symlink");

        assert_eq!(
            files_to_process(&[arg(&first), arg(&second)]),
            vec![FileToProcess {
                path: first,
                destination: std::fs::canonicalize(&file).expect("resolve"),
            }]
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_file_reached_through_a_linked_directory_is_processed_once() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let real = dir.path().join("real");
        let linked = dir.path().join("linked");
        std::fs::create_dir(&real).expect("mkdir");
        std::os::unix::fs::symlink(&real, &linked).expect("symlink");
        let file = real.join("a.compact");
        std::fs::write(&file, "").expect("write");

        assert_eq!(
            files_to_process(&[arg(&linked.join("a.compact")), arg(&file)]),
            vec![named(&linked.join("a.compact"))]
        );
    }

    #[test]
    fn hard_links_are_processed_separately() {
        // The backends replace the file they write, so rewriting one name leaves the other.
        let dir = tempfile::tempdir().expect("temporary directory");
        let file = dir.path().join("a.compact");
        let link = dir.path().join("link.compact");
        std::fs::write(&file, "").expect("write");
        std::fs::hard_link(&file, &link).expect("hard link");

        assert_eq!(
            files_to_process(&[arg(&file), arg(&link)]),
            vec![named(&file), named(&link)]
        );
    }

    #[test]
    fn a_file_named_by_relative_and_absolute_paths_is_processed_once() {
        // Created under the working directory so it has a relative path; changing the
        // working directory would affect the other tests running alongside.
        let cwd = std::env::current_dir().expect("working directory");
        let dir = tempfile::tempdir_in(&cwd).expect("temporary directory");
        let absolute = dir.path().join("a.compact");
        assert!(absolute.is_absolute());
        std::fs::write(&absolute, "").expect("write");
        let relative = PathBuf::from(".")
            .join(dir.path().file_name().expect("directory name"))
            .join("a.compact");

        assert_eq!(
            files_to_process(&[arg(&relative), arg(&absolute)]),
            vec![named(&relative)]
        );
    }

    #[test]
    fn a_missing_path_is_kept_as_given() {
        let dir = tempfile::tempdir().expect("temporary directory");
        let missing = dir.path().join("missing.compact");

        assert_eq!(
            files_to_process(&[arg(&missing), arg(&missing)]),
            vec![FileToProcess {
                path: missing.clone(),
                destination: missing,
            }]
        );
    }
}
