# This file is part of Compact.
# Copyright (C) 2025 Midnight Foundation
# SPDX-License-Identifier: Apache-2.0
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# 	http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

{
  description = "Compact Compiler";

  # IOG's public binary cache
  nixConfig = {
    extra-substituters = "https://cache.iog.io";
    extra-trusted-public-keys = ["hydra.iohk.io:f/Ea+s+dFdN+3Y/G+FDgSq+a5NEWhJGzdjvKNGv0/EQ="];
  };

  inputs = {
    # fenix dropped x86_64-darwin in e659899 (2026-09-28); pin to a rev before that.
    # This is the revision of the last good x86_64-darwin build on our CI.  There
    # are newer revisions than this before 2026-09-28 but they are not known good.
    # This freezes the Rust toolchain of zkir-v3 and zkir-v4 at whatever stable version
    # that fenix revision pulled in.
    fenix-zkir = {
      url = "github:nix-community/fenix/c957e2d0e505ad7be04c7f2f2f3d7885fb9e242c";
      inputs.nixpkgs.follows = "nixpkgs-zkir";
    };
    onchain-runtime-v4 = {
      # dependency for the ledger 9 Compact runtime release (compact-runtime-v1)
      url = "github:midnightntwrk/midnight-ledger/ledger-9.1.0.2";
    };
    onchain-runtime-v5 = {
      # dependency for the ledger 10 Compact runtime release (compact-runtime-v2)
      url = "github:midnightntwrk/midnight-ledger/ledger-10.1.0.0-rc.0";
    };
    zkir-v3 = {
      # zkir-v3 key-generation binary for v3 IR format
      url = "github:midnightntwrk/midnight-zkir/zkir-3.2.1"; # zkir-v3
      inputs.nixpkgs.follows = "nixpkgs-zkir";
      inputs.fenix.follows = "fenix-zkir";
    };
    zkir-v3-wasm = {
      # zkir-v3-wasm for test-center v3 support
      url = "github:midnightntwrk/midnight-zkir/zkir-3.2.1";
    };
    zkir-v4 = {
      # zkir-v4 key-generation binary for v4 IR format
      url = "github:midnightntwrk/midnight-zkir/zkir-4.0.0-rc.2"; # zkir-v4
      inputs.nixpkgs.follows = "nixpkgs-zkir";
      inputs.fenix.follows = "fenix-zkir";
    };
    zkir-v4-wasm = {
      # zkir-v4-wasm for test-center v4 support
      url = "github:midnightntwrk/midnight-zkir/zkir-4.0.0-rc.2";
    };
    n2c.url = "github:nlewo/nix2container";
    chez-exe.url = "github:tkerber/chez-exe";

    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
    # The release ships both zkir binaries for x86_64-darwin but nixpkgs-unstable dropped that
    # platform, so they are built from 26.05, which supports it until the end of 2026.
    nixpkgs-zkir.url = "github:NixOS/nixpkgs/nixpkgs-26.05-darwin";
    utils.url = "github:numtide/flake-utils";
    inclusive.url = "github:input-output-hk/nix-inclusive";
    npmlock2nix = {
      url = "github:nix-community/npmlock2nix";
      flake = false;
    };
  };

  outputs = {
    self,
    onchain-runtime-v4,
    onchain-runtime-v5,
    zkir-v3,
    zkir-v3-wasm,
    zkir-v4,
    zkir-v4-wasm,
    nixpkgs,
    utils,
    inclusive,
    chez-exe,
    npmlock2nix,
    ...
  } @ inputs:
    utils.lib.eachDefaultSystem (
      system: let
        pkgs = nixpkgs.legacyPackages.${system}.extend (final: prev: {
          # hack to get npmlock2nix working, by pretending we're using an old
          # node version
          nodejs-16_x = final.nodejs;
          nodejs = final.nodejs_24;
        });
        isDarwin = pkgs.lib.hasSuffix "-darwin" system;
        libcrypto = if isDarwin then null else "${pkgs.openssl.out}/lib/libcrypto.so";
        chez = if isDarwin then pkgs.chez.override {
          stdenv = pkgs.llvmPackages_18.stdenv;
        } else pkgs.chez;
        sources = (import ./_sources/generated.nix) {inherit (pkgs) fetchgit fetchurl fetchFromGitHub;};
        nanopass = sources.nanopass.src;
        rough-draft = sources.rough-draft.src;
        runtime-version = (__fromJSON (__readFile ./runtime/compact-runtime-v1/package.json)).version;
        vscode-extension-version = (__fromJSON (__readFile ./editor-support/vsc/compact/package.json)).version;
        nix2container = inputs.n2c.packages.${system}.nix2container;
        chez-exe = inputs.chez-exe.packages.${system}.default;
        runtime-shell-hook =
          ''
            rm node_modules -rf
            # The dependencies of both runtimes: runtime-v2's, then runtime-v1's over them.  The two
            # differ only in the on-chain runtime, so this is runtime-v1's plus onchain-runtime-v5.
            cp -r ${self.packages.${system}.runtime-v2.node-modules}/node_modules node_modules
            chown $USER -R node_modules
            chmod u+w -R node_modules
            cp -r ${self.packages.${system}.runtime-v1.node-modules}/node_modules/. node_modules
            chown $USER -R node_modules
            chmod u+w -R node_modules
            mkdir -p node_modules/@midnightntwrk
            cp -r ${self.packages.${system}.runtime-v1.package}/lib/node_modules/@midnightntwrk/compact-runtime-v1 node_modules/@midnightntwrk/compact-runtime-v1
            cp -r ${self.packages.${system}.runtime-v2.package}/lib/node_modules/@midnightntwrk/compact-runtime-v2 node_modules/@midnightntwrk/compact-runtime-v2
            chown $USER -R node_modules
            chmod u+w -R node_modules
          '';
        test-center-shell-hook =
          ''
            # Set up test-center node_modules
            if [ -d test-center ]; then
              rm -rf test-center/node_modules
              cp -r ${self.packages.${system}.test-center.node-modules}/node_modules test-center/node_modules
              chown $USER -R test-center/node_modules
              chmod u+w -R test-center/node_modules
            fi
          '';
        combined-shell-hook =
          ''
            ${runtime-shell-hook}
            ${test-center-shell-hook}
          '';
        platformSpecificInputs = {
          x86_64-darwin = [ pkgs.darwin.libiconv ];
          x86_64-linux = [ pkgs.musl ];
          aarch64-darwin = [ pkgs.darwin.libiconv ];
          aarch64-linux = [ pkgs.musl ];
        }.${system};
        pretzel-js = (import nix/pretzel/js.nix) {
          inherit (nixpkgs) lib;
          inherit npmlock2nix;
          dry-install = self.packages.${system}.pretzel-dry-install;
        };
        dry-install = pretzel-js.mkPackage {
          pkgs = import nixpkgs {
            inherit system;
            overlays = [ pretzel-js.overlay ];
          };
          src = nix/dry-install;
        };
        # One Compact runtime package: `dir` is its directory, and `onchain-runtime` the flake
        # input providing the on-chain runtime it is built against, published to npm as
        # @midnightntwrk/<onchain-runtime-name>.  `extraNixDependencies` are further
        # packages it takes from flake inputs.
        mkRuntime = { dir, onchain-runtime-name, onchain-runtime, extraNixDependencies ? {} }: let
          inclusive-src = inclusive.lib.inclusive ./. [
            (./. + "/${dir}")
            ./compiler/json.ss
            ./compiler/utils.ss
            ./compiler/field.ss
            ./third_party/compiler/state-case.ss
          ];
        in pretzel-js.mkPackage {
          pkgs = import nixpkgs {
            inherit system;
            overlays = [ pretzel-js.overlay ];
          };
          src = "${inclusive-src}/${dir}";
          overrideBuildAttrs = {
            common = pkgs.lib.trivial.id;
            package = oldAttrs: oldAttrs // {
              buildInputs = [ chez ];
              CHEZSCHEMELIBDIRS = "${inclusive-src}/compiler:${inclusive-src}/third_party/compiler";
            };
            tests = pkgs.lib.trivial.id;
            lints = pkgs.lib.trivial.id;
          };

          nixDependenciesMap = {
            "@midnightntwrk/${onchain-runtime-name}" = let
              pkg = onchain-runtime.packages.${system}.onchain-runtime-wasm;
            in {
              tarPath = "${pkg}/lib/midnight-${onchain-runtime-name}-${pkg.version}.tgz";
              libPath = "${pkg}/lib/node_modules/@midnightntwrk/${onchain-runtime-name}";
            };
          } // extraNixDependencies;
        };
      in
        rec {
          lib.pretzel-js = pretzel-js;
          overlays.pretzel-fetcher = (import pretzel/fetcher.nix).overlay;
          overlays.pretzel-js = lib.pretzel-js.overlay;
          packages.pretzel-dry-install = dry-install.package;
          # compact-runtime-v1, for ledger 9
          packages.runtime-v1 = mkRuntime {
            dir = "runtime/compact-runtime-v1";
            onchain-runtime-name = "onchain-runtime-v4";
            onchain-runtime = onchain-runtime-v4;
          };

          # compact-runtime-v2, for ledger 10
          packages.runtime-v2 = mkRuntime {
            dir = "runtime/compact-runtime-v2";
            onchain-runtime-name = "onchain-runtime-v5";
            onchain-runtime = onchain-runtime-v5;
            extraNixDependencies = {
              # prepareVerification checks inner proofs with zkir's verifyProof
              "@midnightntwrk/zkir-v4" = let
                pkg = zkir-v4-wasm.packages.${system}.zkir-wasm;
              in {
                tarPath = "${pkg}/lib/midnight-zkir-v4-${pkg.version}.tgz";
                libPath = "${pkg}/lib/node_modules/@midnightntwrk/zkir-v4";
              };
            };
          };

          packages.test-center = lib.pretzel-js.mkPackage {
            pkgs = import nixpkgs {
              inherit system;
              overlays = [overlays.pretzel-js];
            };
            src = ./test-center;

            nixDependenciesMap = {
              "@midnightntwrk/zkir-v3" = let
                pkg = zkir-v3-wasm.packages.${system}.zkir-wasm;
              in {
                tarPath = "${pkg}/lib/midnight-zkir-v3-${pkg.version}.tgz";
                libPath = "${pkg}/lib/node_modules/@midnightntwrk/zkir-v3";
              };
              "@midnightntwrk/zkir-v4" = let
                pkg = zkir-v4-wasm.packages.${system}.zkir-wasm;
              in {
                tarPath = "${pkg}/lib/midnight-zkir-v4-${pkg.version}.tgz";
                libPath = "${pkg}/lib/node_modules/@midnightntwrk/zkir-v4";
              };
            };
          };

          packages.compactc-no-runtime = packages.compactc.overrideAttrs (oldAttrs: {
            NODE_PATH = "";
            buildInputs = [
              pkgs.nodejs
              pkgs.typescript
              chez
            ];
            checkPhase = "";
          });

          packages.compactc = pkgs.stdenv.mkDerivation {
            name = "compactc";
            version = "0.38.102"; # NB: also update compiler-version in compiler/compiler-version.ss
            src = inclusive.lib.inclusive ./. [
              ./compiler
              ./examples
              ./flake.nix
              ./runtime/compact-runtime-v1/extract-version.ss
              ./runtime/compact-runtime-v1/package.json
              ./runtime/compact-runtime-v2/package.json
              # the real inner proofs compiler/test.ss verifies through test-center
              ./runtime/compact-runtime-v2/test/fixtures/inner-proofs
              ./srcMaps
              ./test-center
              ./third_party/compiler
            ];

            CHEZSCHEMELIBDIRS = "compiler::obj/compiler:third_party/compiler::obj/third_party/compiler:${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps::obj/compiler";
            COMPACT_LIBCRYPTO = libcrypto;

            NODE_PATH = "${packages.runtime-v1.node-modules}/node_modules";

            buildInputs = [
              pkgs.nodejs
              pkgs.nodePackages.typescript
              packages.runtime-v1.package
              packages.runtime-v1.node-modules
              packages.runtime-v2.package
              packages.runtime-v2.node-modules
              chez
            ] ++ pkgs.lib.optional (!isDarwin) pkgs.openssl;

            buildPhase = ''
              mkdir -p obj/compiler
              sed -e 's;/usr/bin/env .*;'`command -v scheme`' --program;' compiler/compactc.ss > obj/compiler/compactc.ss
              sed -e 's;/usr/bin/env .*;'`command -v scheme`' --program;' compiler/format-compact.ss > obj/compiler/format-compact.ss
              sed -e 's;/usr/bin/env .*;'`command -v scheme`' --program;' compiler/fixup-compact.ss > obj/compiler/fixup-compact.ss
              patchShebangs --host .

              scheme -q << END
                (reset-handler abort)
                (optimize-level 2)
                (compile-imported-libraries #t)
                (generate-wpo-files #t)
                (generate-inspector-information #f)
                (compile-profile #f)
                (compile-program "obj/compiler/compactc.ss" "obj/compiler/compactc.so")
                (compile-program "obj/compiler/format-compact.ss" "obj/compiler/format-compact.so")
                (compile-program "obj/compiler/fixup-compact.ss" "obj/compiler/fixup-compact.so")
                (compile-whole-program "obj/compiler/compactc.wpo" "obj/compactc")
                (compile-whole-program "obj/compiler/format-compact.wpo" "obj/format-compact")
                (compile-whole-program "obj/compiler/fixup-compact.wpo" "obj/fixup-compact")
              END
            '';

            # check if the code was build correctly
            checkPhase = ''
              cp -r ${packages.runtime-v2.node-modules}/node_modules node_modules
              chmod -R +rw node_modules
              cp -r ${packages.runtime-v1.node-modules}/node_modules/. node_modules
              chmod -R +rw node_modules
              mkdir -p node_modules/@midnightntwrk
              cp -r ${packages.runtime-v1.package}/lib/node_modules/@midnightntwrk/compact-runtime-v1 node_modules/@midnightntwrk/compact-runtime-v1
              cp -r ${packages.runtime-v2.package}/lib/node_modules/@midnightntwrk/compact-runtime-v2 node_modules/@midnightntwrk/compact-runtime-v2
              ./compiler/go
              ./srcMaps/test.sh
            '';

            installPhase = ''
              mkdir -p $out/bin
              cp obj/compactc $out/bin
              cp obj/format-compact $out/bin
              cp obj/fixup-compact $out/bin
              chmod +x $out/bin/compactc
              chmod +x $out/bin/format-compact
              chmod +x $out/bin/fixup-compact
            '';
          };

          packages.compactc-binary-nixos = let
            linking-pkgs = if pkgs.lib.hasSuffix "linux" system then pkgs.pkgsMusl else pkgs;
            platformSpecificInputs = with linking-pkgs; {
              x86_64-darwin = [ darwin.libiconv ];
              x86_64-linux = [ ];
              aarch64-darwin = [ darwin.libiconv ];
              aarch64-linux = [ ];
            }.${system};
          in linking-pkgs.stdenv.mkDerivation {
            name = "compactc-binary-nixos";
            version = "0.0.1";
            src = inclusive.lib.inclusive ./. [
              ./compiler
              ./examples
              ./flake.nix
              ./runtime/compact-runtime-v1/extract-version.ss
              ./runtime/compact-runtime-v1/package.json
              ./runtime/compact-runtime-v2/package.json
              ./srcMaps
              ./test-center
              ./third_party/compiler
            ];

            CHEZSCHEMELIBDIRS = "compiler::obj/compiler:third_party/compiler::obj/third_party/compiler:${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps::obj/compiler";

            buildInputs = [
              chez-exe
            ] ++ platformSpecificInputs;

            buildPhase = ''
              mkdir -p obj/compiler

              sed -e 's;/usr/bin/env .*;'`command -v scheme`' --program;' compiler/compactc.ss > obj/compiler/compactc.ss
              sed -e 's;/usr/bin/env .*;'`command -v scheme`' --program;' compiler/format-compact.ss > obj/compiler/format-compact.ss
              sed -e 's;/usr/bin/env .*;'`command -v scheme`' --program;' compiler/fixup-compact.ss > obj/compiler/fixup-compact.ss

              compile-chez-program --optimize-level 2 obj/compiler/compactc.ss
              compile-chez-program --optimize-level 2 obj/compiler/format-compact.ss
              compile-chez-program --optimize-level 2 obj/compiler/fixup-compact.ss
            '';

            installPhase = ''
              mkdir -p $out/bin

              for exe in compactc format-compact fixup-compact; do
                cp "obj/compiler/$exe" $out/bin
                chmod +x "$out/bin/$exe"
              done
            '' + (if isDarwin then ''
              for exe in compactc format-compact fixup-compact; do
                install_name_tool -change ${pkgs.darwin.libiconv}/lib/libiconv.2.dylib /usr/lib/libiconv.2.dylib "$out/bin/$exe"
              done
            '' else "");
          };

          # The upstream zkir-v3 package produces bin/zkir (the same name in
          # every zkir version).  Wrap it so the binary is available as
          # bin/zkir-v3, which is the name the compiler invokes.
          packages.zkir-v3-bin = pkgs.runCommand "zkir-v3-bin" {} ''
            mkdir -p $out/bin
            ln -s ${zkir-v3.packages.${system}.zkir}/bin/zkir $out/bin/zkir-v3
          '';

          # Likewise for zkir-v4, which the compiler invokes under --feature-ledger-10.
          packages.zkir-v4-bin = pkgs.runCommand "zkir-v4-bin" {} ''
            mkdir -p $out/bin
            ln -s ${zkir-v4.packages.${system}.zkir}/bin/zkir $out/bin/zkir-v4
          '';

          packages.compactc-binaryWrapperScript-nixos = pkgs.writeShellScriptBin "run-compactc" ''
            PATH=${pkgs.lib.makeBinPath [ packages.compactc-binary-nixos packages.zkir-v3-bin packages.zkir-v4-bin ]} \
            compactc $@
          '';

          packages.compactc-binary = pkgs.stdenv.mkDerivation {
            name = "compactc-binary-dist";
            version = "0.0.1";
            src = packages.compactc-binary-nixos;

            installPhase = ''
              mkdir -p $out/bin $out/lib
              cp bin/compactc $out/bin
              mv $out/bin/compactc $out/bin/compactc.bin
              cp ${zkir-v3.packages.${system}.zkir}/bin/zkir $out/lib/zkir-v3
              cp ${zkir-v4.packages.${system}.zkir}/bin/zkir $out/lib/zkir-v4

              chmod +w $out/lib/zkir-v3
              chmod +w $out/lib/zkir-v4

              touch $out/bin/compactc
              chmod +x $out/bin/compactc

              cat <<EOF > $out/bin/compactc
              #!/usr/bin/env bash
              thisdir="\$(cd \$(dirname \$0) ; pwd -P)"
              PATH="\$thisdir:\$PATH"
              exec "\$thisdir/compactc.bin" "\$@"
              EOF

              for exe in format-compact fixup-compact; do
                cp "bin/$exe" $out/bin
                chmod +x "$out/bin/$exe"
              done
            '' + (if isDarwin then ''
              install_name_tool -change ${inputs.zkir-v3.inputs.nixpkgs.legacyPackages.${system}.darwin.libiconv}/lib/libiconv.2.dylib /usr/lib/libiconv.2.dylib "$out/lib/zkir-v3"
              install_name_tool -change ${inputs.zkir-v4.inputs.nixpkgs.legacyPackages.${system}.darwin.libiconv}/lib/libiconv.2.dylib /usr/lib/libiconv.2.dylib "$out/lib/zkir-v4"
            '' else "");

            dontFixup = true;
          };

          packages.compactc-oci = with pkgs // packages; nix2container.buildImage {
            name = "compactc";
            tag = compactc.version;
            copyToRoot = [
              # When we want tools in /, we need to symlink them in order to
              # still have libraries in /nix/store. This behavior differs from
              # dockerTools.buildImage but this allows to avoid having files
              # in both / and /nix/store.
              (pkgs.buildEnv {
                name = "root";
                paths = [
                  bashInteractive
                  coreutils
                ];
                pathsToLink = [ "/bin" ];
              })
            ];

            config = {
              entrypoint = [ "${bashInteractive}/bin/bash" "-c" ];
              Cmd = [ "${compactc}/bin/compactc" ];
              Env = [
                "PATH=${pkgs.lib.makeBinPath [
                  compactc
                  zkir-v3-bin
                  zkir-v4-bin
                ]}"
              ];
            };
            layers = [
              (nix2container.buildLayer {
                deps = [
                  compactc
                  zkir-v3-bin
                  zkir-v4-bin
                ];
              })
            ];
          };

          packages.compact-vscode-extension-node-modules = pkgs.mkYarnModules {
            pname = "compact-vscode-extension-node-modules";
            version = vscode-extension-version;
            packageJSON = ./editor-support/vsc/compact/package.json;
            yarnLock = ./editor-support/vsc/compact/yarn.lock;
          };

          packages.compact-vscode-extension =
            pkgs.lib.customisation.overrideDerivation (pkgs.stdenv.mkDerivation rec {
              pname = "compact-vscode-extension";
              version = vscode-extension-version;
              src = ./editor-support/vsc/compact;
              buildInputs = with pkgs; [
                nodejs
                yarn
              ];
              nativeBuildInputs = [
                 chez
                 packages.compactc
              ];

              TEST_COMPACT_PATH = ./test-center/compact/test.compact;
              CHEZSCHEMELIBDIRS = "${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps:compiler::obj/compiler:third_party/compiler::obj/third_party/compiler";

              buildPhase = ''
                ln -s ${packages.compact-vscode-extension-node-modules}/node_modules
              '';

              doCheck = true;

              checkPhase = ''
                echo Get compiler
                mkdir -p tmp/obj
                cp -R ${packages.compactc.src}/* tmp
                cd tmp

                echo Export current keywords
                scheme --program ./compiler/export-keywords.ss $(pwd)/../tests/resources/keywords.json
                cat $(pwd)/../tests/resources/keywords.json
                cd ..

                echo Run unit tests
                yarn run --offline test --ci --reporters=jest-silent-reporter --reporters=summary
              '';

            installPhase = ''
              mkdir -p $out
              yarn build
              yarn vsce package --yarn -o $out
            '';
          })
           (drv: {
              extensionFile = drv.outPath + "/compact-${drv.version}.vsix";
            });

          packages.test-src-maps = pkgs.lib.customisation.overrideDerivation (pkgs.stdenv.mkDerivation {
            pname = "compact-source-maps-tests";
            version = vscode-extension-version;
            src = ./test-src-maps;
            buildInputs = with pkgs; [
              nodejs
              yarn
            ];

            buildPhase = ''
              yarn --offline build
            '';

            doCheck = true;

            checkPhase = ''
              yarn run --offline test
            '';

            installPhase = ''
              mkdir -p $out
              touch $out/ok
            '';
          });

          packages.all = pkgs.symlinkJoin {
            name = "compact-all";
            meta.mainProgram = "compactc";
            paths = [
              packages.compactc
              packages.zkir-v3-bin
              packages.zkir-v4-bin
              packages.compact-vscode-extension
            ];
          };

          packages.default = packages.all;

          devShells.default = pkgs.mkShell {
            inputsFrom = with packages; [compactc];
            packages = [
              pkgs.git
              pkgs.nodejs
              pkgs.yarn
              pkgs.alejandra
              packages.runtime-v1.package
              packages.runtime-v1.node-modules
              packages.test-center.package
              packages.test-center.node-modules
            ];
            shellHook = combined-shell-hook;

            CHEZSCHEMELIBDIRS = "compiler::obj/compiler:third_party/compiler::obj/third_party/compiler:${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps";
            COMPACT_LIBCRYPTO = libcrypto;
            WASM_BINDGEN_WEAKREF = 1;
            WASM_BINDGEN_EXTERNREF = 1;
          };

          devShells.with-zkir = packages.runtime-v1.mkShell {
            inputsFrom = with packages; [compactc];
            packages = [
              pkgs.git
              pkgs.nodejs
              pkgs.yarn
              pkgs.binaryen
              packages.runtime-v1.package
              packages.runtime-v1.node-modules
              packages.test-center.package
              packages.test-center.node-modules
              packages.zkir-v3-bin
              packages.zkir-v4-bin
            ];
            shellHook = combined-shell-hook;

            CHEZSCHEMELIBDIRS = "compiler::obj/compiler:third_party/compiler::obj/third_party/compiler:${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps";
            COMPACT_LIBCRYPTO = libcrypto;
          };

          devShells.compiler = pkgs.mkShell {
            inputsFrom = with packages; [compactc];
            packages = [
              pkgs.git
              packages.compactc
              pkgs.yarn
              packages.zkir-v3-bin
              packages.zkir-v4-bin
            ];

            CHEZSCHEMELIBDIRS = "compiler::obj/compiler:third_party/compiler::obj/third_party/compiler:${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps";
            COMPACT_LIBCRYPTO = libcrypto;
          };
          devShells.test-contracts = pkgs.mkShell {
            inputsFrom = with packages; [compactc];
            packages = [
              packages.compactc
              packages.runtime-v1.package
              packages.runtime-v2.package
              pkgs.yarn
              packages.zkir-v3-bin
              packages.zkir-v4-bin
            ];

            COMPACT_RUNTIME_PKG = "${packages.runtime-v1.package}/lib/node_modules/@midnightntwrk/compact-runtime-v1";
            # The ledger 10 runtime, for fixtures compiled with --feature-ledger-10.
            COMPACT_RUNTIME_V2_PKG = "${packages.runtime-v2.package}/lib/node_modules/@midnightntwrk/compact-runtime-v2";
            CHEZSCHEMELIBDIRS = "compiler::obj/compiler:third_party/compiler::obj/third_party/compiler:${nanopass}::obj/nanopass:${rough-draft}/src::obj/rough-draft:srcMaps::obj/srcMaps";
            COMPACT_LIBCRYPTO = libcrypto;
          };

          devShells.runtime = packages.runtime-v1.mkShell {
            packages = [
              pkgs.git
              pkgs.nodejs
              pkgs.chez
            ];
            shellHook = runtime-shell-hook;
          };

          devShells.dapp = packages.runtime-v1.mkShell {
            packages = [
              pkgs.git
              packages.compactc
              packages.runtime-v1.package
              packages.runtime-v1.node-modules
              packages.zkir-v3-bin
              packages.zkir-v4-bin
              pkgs.nodejs
              pkgs.yarn
            ];
            shellHook = runtime-shell-hook;
          };

          formatter = pkgs.alejandra;
        }
    );
}
