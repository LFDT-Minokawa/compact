# Compact language usage index

Scanned the **743 fixtures** in `test-contracts/`.

## Not covered by any fixture — 21

| name | group |
|---|---|
| `Kernel.caller` | Ledger ADT operations |
| `Cell.write` | Ledger ADT operations |
| `Cell.resetToDefault` | Ledger ADT operations |
| `Cell.writeCoin` | Ledger ADT operations |
| `ShieldedReceive` | Event types |
| `ShieldedMint` | Event types |
| `ShieldedBurn` | Event types |
| `UnshieldedSpend` | Event types |
| `UnshieldedReceive` | Event types |
| `UnshieldedMint` | Event types |
| `UnshieldedBurn` | Event types |
| `Unpaused` | Event types |
| `sha512` | Native circuits and witnesses |
| `neg` | Native circuits and witnesses |
| `inv` | Native circuits and witnesses |
| `secp256k1PointX` | Native circuits and witnesses |
| `secp256k1PointY` | Native circuits and witnesses |
| `secp256r1PointX` | Native circuits and witnesses |
| `secp256r1PointY` | Native circuits and witnesses |
| `curve25519PointX` | Native circuits and witnesses |
| `curve25519PointY` | Native circuits and witnesses |

## Builtin types — 6/6 covered

Declared in `parser.ss — keywordDataTypes`.

| name | first usage | uses |
|---|---|---:|
| `Boolean` | [`test-contracts/keywords/assert/old_statement_syntax/assert_old_statement_syntax.compact:21`](../../test-contracts/keywords/assert/old_statement_syntax/assert_old_statement_syntax.compact#L21) | 287 |
| `Bytes` | [`test-contracts/keywords/circuit/duplicate_definitions_unused/circuit_duplicate_definitions_unused.compact:16`](../../test-contracts/keywords/circuit/duplicate_definitions_unused/circuit_duplicate_definitions_unused.compact#L16) | 684 |
| `Field` | [`test-contracts/keywords/assert/in_untaken_branch/assert_in_untaken_branch.compact:16`](../../test-contracts/keywords/assert/in_untaken_branch/assert_in_untaken_branch.compact#L16) | 966 |
| `Opaque` | [`test-contracts/keywords/ledger/digit_leading_program_element/ledger_digit_leading_program_element.compact:18`](../../test-contracts/keywords/ledger/digit_leading_program_element/ledger_digit_leading_program_element.compact#L18) | 16 |
| `Uint` | [`test-contracts/keywords/circuit/communications_commitment/default/circuit_communications_commitment_default.compact:16`](../../test-contracts/keywords/circuit/communications_commitment/default/circuit_communications_commitment_default.compact#L16) | 548 |
| `Vector` | [`test-contracts/keywords/circuit/overload_ambiguous_by_widening/circuit_overload_ambiguous_by_widening.compact:16`](../../test-contracts/keywords/circuit/overload_ambiguous_by_widening/circuit_overload_ambiguous_by_widening.compact#L16) | 230 |

## Standard library circuits — 33/33 covered

Declared in `shipped Compact libraries — export circuit`.

| name | first usage | uses |
|---|---|---:|
| `some` | [`test-contracts/keywords/import/stdlib_requires_import/import_stdlib_requires_import.compact:18`](../../test-contracts/keywords/import/stdlib_requires_import/import_stdlib_requires_import.compact#L18) | 4 |
| `none` | [`test-contracts/stdlib/curve25519/default/maybe_either/curve25519_default_maybe_either.compact:30`](../../test-contracts/stdlib/curve25519/default/maybe_either/curve25519_default_maybe_either.compact#L30) | 2 |
| `left` | [`test-contracts/keywords/circuit/distinct_nested_pattern_parameter/circuit_distinct_nested_pattern_parameter.compact:16`](../../test-contracts/keywords/circuit/distinct_nested_pattern_parameter/circuit_distinct_nested_pattern_parameter.compact#L16) | 8 |
| `right` | [`test-contracts/keywords/circuit/distinct_nested_pattern_parameter/circuit_distinct_nested_pattern_parameter.compact:16`](../../test-contracts/keywords/circuit/distinct_nested_pattern_parameter/circuit_distinct_nested_pattern_parameter.compact#L16) | 6 |
| `merkleTreePathRoot` | [`test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact:27`](../../test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact#L27) | 4 |
| `merkleTreePathRootNoLeafHash` | [`test-contracts/stdlib/merkle_tree/path_root_no_leaf_hash/merkle_tree_path_root_no_leaf_hash.compact:31`](../../test-contracts/stdlib/merkle_tree/path_root_no_leaf_hash/merkle_tree_path_root_no_leaf_hash.compact#L31) | 1 |
| `nativeToken` | [`test-contracts/stdlib/native_token/semantics/native_token_semantics.compact:20`](../../test-contracts/stdlib/native_token/semantics/native_token_semantics.compact#L20) | 1 |
| `tokenType` | [`test-contracts/stdlib/token_type/semantics/token_type_semantics.compact:24`](../../test-contracts/stdlib/token_type/semantics/token_type_semantics.compact#L24) | 1 |
| `mintShieldedToken` | [`test-contracts/keywords/constructor/cannot_call_kernel_self_as_shielded_recipient/constructor_cannot_call_kernel_self_as_shielded_recipient.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_self_as_shielded_recipient/constructor_cannot_call_kernel_self_as_shielded_recipient.compact#L19) | 8 |
| `evolveNonce` | [`test-contracts/stdlib/evolve_nonce/semantics/evolve_nonce_semantics.compact:20`](../../test-contracts/stdlib/evolve_nonce/semantics/evolve_nonce_semantics.compact#L20) | 1 |
| `shieldedBurnAddress` | [`test-contracts/stdlib/shielded_burn_address/semantics/shielded_burn_address_semantics.compact:20`](../../test-contracts/stdlib/shielded_burn_address/semantics/shielded_burn_address_semantics.compact#L20) | 1 |
| `receiveShielded` | [`test-contracts/keywords/constructor/cannot_call_receive_shielded/constructor_cannot_call_receive_shielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_receive_shielded/constructor_cannot_call_receive_shielded.compact#L19) | 12 |
| `sendShielded` | [`test-contracts/keywords/constructor/cannot_call_send_shielded/constructor_cannot_call_send_shielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_send_shielded/constructor_cannot_call_send_shielded.compact#L19) | 2 |
| `sendImmediateShielded` | [`test-contracts/keywords/constructor/cannot_call_send_immediate_shielded/constructor_cannot_call_send_immediate_shielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_send_immediate_shielded/constructor_cannot_call_send_immediate_shielded.compact#L19) | 2 |
| `mergeCoin` | [`test-contracts/keywords/constructor/cannot_call_merge_coin/constructor_cannot_call_merge_coin.compact:19`](../../test-contracts/keywords/constructor/cannot_call_merge_coin/constructor_cannot_call_merge_coin.compact#L19) | 2 |
| `mergeCoinImmediate` | [`test-contracts/keywords/constructor/cannot_call_merge_coin_immediate/constructor_cannot_call_merge_coin_immediate.compact:19`](../../test-contracts/keywords/constructor/cannot_call_merge_coin_immediate/constructor_cannot_call_merge_coin_immediate.compact#L19) | 2 |
| `blockTimeLt` | [`test-contracts/keywords/constructor/cannot_call_block_time_lt/constructor_cannot_call_block_time_lt.compact:19`](../../test-contracts/keywords/constructor/cannot_call_block_time_lt/constructor_cannot_call_block_time_lt.compact#L19) | 2 |
| `blockTimeGte` | [`test-contracts/keywords/constructor/cannot_call_block_time_gte/constructor_cannot_call_block_time_gte.compact:19`](../../test-contracts/keywords/constructor/cannot_call_block_time_gte/constructor_cannot_call_block_time_gte.compact#L19) | 2 |
| `blockTimeGt` | [`test-contracts/keywords/constructor/cannot_call_block_time_gt/constructor_cannot_call_block_time_gt.compact:19`](../../test-contracts/keywords/constructor/cannot_call_block_time_gt/constructor_cannot_call_block_time_gt.compact#L19) | 2 |
| `blockTimeLte` | [`test-contracts/keywords/constructor/cannot_call_block_time_lte/constructor_cannot_call_block_time_lte.compact:19`](../../test-contracts/keywords/constructor/cannot_call_block_time_lte/constructor_cannot_call_block_time_lte.compact#L19) | 2 |
| `mintUnshieldedToken` | [`test-contracts/keywords/constructor/cannot_call_kernel_self_as_unshielded_recipient/constructor_cannot_call_kernel_self_as_unshielded_recipient.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_self_as_unshielded_recipient/constructor_cannot_call_kernel_self_as_unshielded_recipient.compact#L19) | 8 |
| `sendUnshielded` | [`test-contracts/keywords/constructor/cannot_call_send_unshielded/constructor_cannot_call_send_unshielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_send_unshielded/constructor_cannot_call_send_unshielded.compact#L19) | 2 |
| `receiveUnshielded` | [`test-contracts/keywords/constructor/cannot_call_receive_unshielded/constructor_cannot_call_receive_unshielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_receive_unshielded/constructor_cannot_call_receive_unshielded.compact#L19) | 2 |
| `unshieldedBalance` | [`test-contracts/stdlib/unshielded_balance/balance/unshielded_balance_balance.compact:21`](../../test-contracts/stdlib/unshielded_balance/balance/unshielded_balance_balance.compact#L21) | 1 |
| `unshieldedBalanceLt` | [`test-contracts/stdlib/unshielded_balance/less_than/unshielded_balance_less_than.compact:21`](../../test-contracts/stdlib/unshielded_balance/less_than/unshielded_balance_less_than.compact#L21) | 1 |
| `unshieldedBalanceGte` | [`test-contracts/stdlib/unshielded_balance/greater_than_or_equal/unshielded_balance_greater_than_or_equal.compact:24`](../../test-contracts/stdlib/unshielded_balance/greater_than_or_equal/unshielded_balance_greater_than_or_equal.compact#L24) | 1 |
| `unshieldedBalanceGt` | [`test-contracts/stdlib/unshielded_balance/greater_than/unshielded_balance_greater_than.compact:21`](../../test-contracts/stdlib/unshielded_balance/greater_than/unshielded_balance_greater_than.compact#L21) | 1 |
| `unshieldedBalanceLte` | [`test-contracts/stdlib/unshielded_balance/less_than_or_equal/unshielded_balance_less_than_or_equal.compact:21`](../../test-contracts/stdlib/unshielded_balance/less_than_or_equal/unshielded_balance_less_than_or_equal.compact#L21) | 1 |
| `jubjubSchnorrVerify` | [`test-contracts/stdlib/jubjub/schnorr/identity_key_ledger_10/jubjub_schnorr_identity_key_ledger_10.compact:26`](../../test-contracts/stdlib/jubjub/schnorr/identity_key_ledger_10/jubjub_schnorr_identity_key_ledger_10.compact#L26) | 2 |
| `secp256k1EcdsaVerify` | [`test-contracts/stdlib/secp256k1/bitcoin_kat/secp256k1_bitcoin_kat.compact:43`](../../test-contracts/stdlib/secp256k1/bitcoin_kat/secp256k1_bitcoin_kat.compact#L43) | 16 |
| `secp256k1EthereumAddress` | [`test-contracts/stdlib/secp256k1/ethereum_address_rejects_identity/secp256k1_ethereum_address_rejects_identity.compact:20`](../../test-contracts/stdlib/secp256k1/ethereum_address_rejects_identity/secp256k1_ethereum_address_rejects_identity.compact#L20) | 3 |
| `secp256r1EcdsaVerify` | [`test-contracts/stdlib/secp256r1/ecdsa_verify/secp256r1_ecdsa_verify.compact:34`](../../test-contracts/stdlib/secp256r1/ecdsa_verify/secp256r1_ecdsa_verify.compact#L34) | 17 |
| `ed25519Verify` | [`test-contracts/stdlib/curve25519/slow/verify_sequential/curve25519_verify_sequential.compact:31`](../../test-contracts/stdlib/curve25519/slow/verify_sequential/curve25519_verify_sequential.compact#L31) | 31 |

## Standard library structs — 15/15 covered

Declared in `shipped Compact libraries — export struct`.

| name | first usage | uses |
|---|---|---:|
| `Maybe` | [`test-contracts/keywords/import/stdlib_requires_import/import_stdlib_requires_import.compact:17`](../../test-contracts/keywords/import/stdlib_requires_import/import_stdlib_requires_import.compact#L17) | 22 |
| `Either` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact:21`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact#L21) | 40 |
| `MerkleTreeDigest` | [`test-contracts/stdlib/merkle_tree/digest_default/merkle_tree_digest_default.compact:19`](../../test-contracts/stdlib/merkle_tree/digest_default/merkle_tree_digest_default.compact#L19) | 2 |
| `MerkleTreePathEntry` | [`test-contracts/stdlib/merkle_tree/path_entry_default/merkle_tree_path_entry_default.compact:19`](../../test-contracts/stdlib/merkle_tree/path_entry_default/merkle_tree_path_entry_default.compact#L19) | 2 |
| `MerkleTreePath` | [`test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact:26`](../../test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact#L26) | 5 |
| `ContractAddress` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact:21`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact#L21) | 34 |
| `ShieldedCoinInfo` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact:20`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact#L20) | 34 |
| `QualifiedShieldedCoinInfo` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_input/constructor_cannot_call_create_zswap_input.compact:19`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_input/constructor_cannot_call_create_zswap_input.compact#L19) | 51 |
| `ZswapCoinPublicKey` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact:21`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact#L21) | 23 |
| `ShieldedSendResult` | [`test-contracts/primitives/bytes/slice/length_exceeds_max/bytes_slice_length_exceeds_max.compact:23`](../../test-contracts/primitives/bytes/slice/length_exceeds_max/bytes_slice_length_exceeds_max.compact#L23) | 3 |
| `UserAddress` | [`test-contracts/keywords/constructor/cannot_call_kernel_claim_unshielded_coin_spend/constructor_cannot_call_kernel_claim_unshielded_coin_spend.compact:21`](../../test-contracts/keywords/constructor/cannot_call_kernel_claim_unshielded_coin_spend/constructor_cannot_call_kernel_claim_unshielded_coin_spend.compact#L21) | 6 |
| `JubjubSchnorrSignature` | [`test-contracts/stdlib/jubjub/schnorr/identity_key_ledger_10/jubjub_schnorr_identity_key_ledger_10.compact:23`](../../test-contracts/stdlib/jubjub/schnorr/identity_key_ledger_10/jubjub_schnorr_identity_key_ledger_10.compact#L23) | 2 |
| `Secp256k1EcdsaSignature` | [`test-contracts/stdlib/secp256k1/bitcoin_kat/secp256k1_bitcoin_kat.compact:40`](../../test-contracts/stdlib/secp256k1/bitcoin_kat/secp256k1_bitcoin_kat.compact#L40) | 12 |
| `Secp256r1EcdsaSignature` | [`test-contracts/stdlib/secp256r1/ecdsa_verify/secp256r1_ecdsa_verify.compact:31`](../../test-contracts/stdlib/secp256r1/ecdsa_verify/secp256r1_ecdsa_verify.compact#L31) | 13 |
| `Ed25519Signature` | [`test-contracts/stdlib/curve25519/slow/verify_sequential/curve25519_verify_sequential.compact:27`](../../test-contracts/stdlib/curve25519/slow/verify_sequential/curve25519_verify_sequential.compact#L27) | 27 |

## Ledger ADT operations — 79/83 covered

Declared in `compiler sources — declare-ledger-adt`.

| name | first usage | uses |
|---|---|---:|
| `Kernel.claimZswapNullifier` | [`test-contracts/keywords/constructor/cannot_call_kernel_claim_zswap_nullifier/constructor_cannot_call_kernel_claim_zswap_nullifier.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_claim_zswap_nullifier/constructor_cannot_call_kernel_claim_zswap_nullifier.compact#L19) | 3 |
| `Kernel.claimZswapCoinSpend` | [`test-contracts/keywords/constructor/cannot_call_kernel_claim_zswap_coin_spend/constructor_cannot_call_kernel_claim_zswap_coin_spend.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_claim_zswap_coin_spend/constructor_cannot_call_kernel_claim_zswap_coin_spend.compact#L19) | 3 |
| `Kernel.claimZswapCoinReceive` | [`test-contracts/keywords/constructor/cannot_call_kernel_claim_zswap_coin_receive/constructor_cannot_call_kernel_claim_zswap_coin_receive.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_claim_zswap_coin_receive/constructor_cannot_call_kernel_claim_zswap_coin_receive.compact#L19) | 3 |
| `Kernel.claimContractCall` | [`test-contracts/keywords/constructor/cannot_call_kernel_claim_contract_call/constructor_cannot_call_kernel_claim_contract_call.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_claim_contract_call/constructor_cannot_call_kernel_claim_contract_call.compact#L19) | 3 |
| `Kernel.checkpoint` | [`test-contracts/keywords/constructor/cannot_call_kernel_checkpoint/constructor_cannot_call_kernel_checkpoint.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_checkpoint/constructor_cannot_call_kernel_checkpoint.compact#L19) | 3 |
| `Kernel.mintShielded` | [`test-contracts/keywords/constructor/cannot_call_kernel_mint_shielded/constructor_cannot_call_kernel_mint_shielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_mint_shielded/constructor_cannot_call_kernel_mint_shielded.compact#L19) | 3 |
| `Kernel.self` | [`test-contracts/keywords/constructor/cannot_call_kernel_self_as_shielded_recipient/constructor_cannot_call_kernel_self_as_shielded_recipient.compact:23`](../../test-contracts/keywords/constructor/cannot_call_kernel_self_as_shielded_recipient/constructor_cannot_call_kernel_self_as_shielded_recipient.compact#L23) | 8 |
| `Kernel.caller` | **no fixture** | 0 |
| `Kernel.mintUnshielded` | [`test-contracts/keywords/constructor/cannot_call_kernel_mint_unshielded/constructor_cannot_call_kernel_mint_unshielded.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_mint_unshielded/constructor_cannot_call_kernel_mint_unshielded.compact#L19) | 2 |
| `Kernel.claimUnshieldedCoinSpend` | [`test-contracts/keywords/constructor/cannot_call_kernel_claim_unshielded_coin_spend/constructor_cannot_call_kernel_claim_unshielded_coin_spend.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_claim_unshielded_coin_spend/constructor_cannot_call_kernel_claim_unshielded_coin_spend.compact#L19) | 2 |
| `Kernel.incUnshieldedOutputs` | [`test-contracts/keywords/constructor/cannot_call_kernel_inc_unshielded_outputs/constructor_cannot_call_kernel_inc_unshielded_outputs.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_inc_unshielded_outputs/constructor_cannot_call_kernel_inc_unshielded_outputs.compact#L19) | 2 |
| `Kernel.incUnshieldedInputs` | [`test-contracts/keywords/constructor/cannot_call_kernel_inc_unshielded_inputs/constructor_cannot_call_kernel_inc_unshielded_inputs.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_inc_unshielded_inputs/constructor_cannot_call_kernel_inc_unshielded_inputs.compact#L19) | 2 |
| `Kernel.balance` | [`test-contracts/stdlib/kernel/balance/kernel_balance.compact:20`](../../test-contracts/stdlib/kernel/balance/kernel_balance.compact#L20) | 1 |
| `Kernel.balanceLessThan` | [`test-contracts/stdlib/kernel/balance/kernel_balance.compact:27`](../../test-contracts/stdlib/kernel/balance/kernel_balance.compact#L27) | 1 |
| `Kernel.balanceGreaterThan` | [`test-contracts/stdlib/kernel/balance/kernel_balance.compact:34`](../../test-contracts/stdlib/kernel/balance/kernel_balance.compact#L34) | 1 |
| `Kernel.blockTimeLessThan` | [`test-contracts/keywords/constructor/cannot_call_kernel_block_time_less_than/constructor_cannot_call_kernel_block_time_less_than.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_block_time_less_than/constructor_cannot_call_kernel_block_time_less_than.compact#L19) | 1 |
| `Kernel.blockTimeGreaterThan` | [`test-contracts/keywords/constructor/cannot_call_kernel_block_time_greater_than/constructor_cannot_call_kernel_block_time_greater_than.compact:19`](../../test-contracts/keywords/constructor/cannot_call_kernel_block_time_greater_than/constructor_cannot_call_kernel_block_time_greater_than.compact#L19) | 1 |
| `Cell.read` | [`test-contracts/keywords/type/new_type_of_ledger_adts/type_new_type_of_ledger_adts.compact:60`](../../test-contracts/keywords/type/new_type_of_ledger_adts/type_new_type_of_ledger_adts.compact#L60) | 1 |
| `Cell.write` | **no fixture** | 0 |
| `Cell.resetToDefault` | **no fixture** | 0 |
| `Cell.writeCoin` | **no fixture** | 0 |
| `Counter.read` | [`test-contracts/keywords/const/initializer_side_effects/const_initializer_side_effects.compact:22`](../../test-contracts/keywords/const/initializer_side_effects/const_initializer_side_effects.compact#L22) | 15 |
| `Counter.lessThan` | [`test-contracts/stdlib/counter/less_than/counter_less_than.compact:23`](../../test-contracts/stdlib/counter/less_than/counter_less_than.compact#L23) | 2 |
| `Counter.increment` | [`test-contracts/keywords/const/initializer_side_effects/const_initializer_side_effects.compact:22`](../../test-contracts/keywords/const/initializer_side_effects/const_initializer_side_effects.compact#L22) | 44 |
| `Counter.decrement` | [`test-contracts/keywords/contract/graph_siblings/contract_graph_siblings.compact:33`](../../test-contracts/keywords/contract/graph_siblings/contract_graph_siblings.compact#L33) | 4 |
| `Counter.raiseTo` | [`test-contracts/stdlib/counter/raise_and_lower/counter_raise_and_lower.compact:23`](../../test-contracts/stdlib/counter/raise_and_lower/counter_raise_and_lower.compact#L23) | 3 |
| `Counter.lowerTo` | [`test-contracts/stdlib/counter/raise_and_lower/counter_raise_and_lower.compact:27`](../../test-contracts/stdlib/counter/raise_and_lower/counter_raise_and_lower.compact#L27) | 3 |
| `Counter.resetToDefault` | [`test-contracts/keywords/ledger/update_result_is_unit/ledger_update_result_is_unit.compact:37`](../../test-contracts/keywords/ledger/update_result_is_unit/ledger_update_result_is_unit.compact#L37) | 3 |
| `Set.resetToDefault` | [`test-contracts/stdlib/set/enum_element/set_enum_element.compact:36`](../../test-contracts/stdlib/set/enum_element/set_enum_element.compact#L36) | 4 |
| `Set.isEmpty` | [`test-contracts/stdlib/set/enum_element/set_enum_element.compact:37`](../../test-contracts/stdlib/set/enum_element/set_enum_element.compact#L37) | 6 |
| `Set.size` | [`test-contracts/keywords/type/alias_of_qualified_coin_info/type_alias_of_qualified_coin_info.compact:30`](../../test-contracts/keywords/type/alias_of_qualified_coin_info/type_alias_of_qualified_coin_info.compact#L30) | 13 |
| `Set.member` | [`test-contracts/keywords/ledger/operation_arguments_trailing_comma/ledger_operation_arguments_trailing_comma.compact:23`](../../test-contracts/keywords/ledger/operation_arguments_trailing_comma/ledger_operation_arguments_trailing_comma.compact#L23) | 17 |
| `Set.insert` | [`test-contracts/keywords/if/branches_write_ledger/if_branches_write_ledger.compact:38`](../../test-contracts/keywords/if/branches_write_ledger/if_branches_write_ledger.compact#L38) | 16 |
| `Set.remove` | [`test-contracts/stdlib/set/circuit_arguments/set_circuit_arguments.compact:32`](../../test-contracts/stdlib/set/circuit_arguments/set_circuit_arguments.compact#L32) | 7 |
| `Set.insertCoin` | [`test-contracts/keywords/type/alias_of_qualified_coin_info/type_alias_of_qualified_coin_info.compact:29`](../../test-contracts/keywords/type/alias_of_qualified_coin_info/type_alias_of_qualified_coin_info.compact#L29) | 4 |
| `NumberedSet.read` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:60`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L60) | 14 |
| `NumberedSet.lessThan` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:48`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L48) | 3 |
| `NumberedSet.lookup` | [`test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact:25`](../../test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact#L25) | 19 |
| `NumberedSet.member` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:68`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L68) | 8 |
| `NumberedSet.size` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:72`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L72) | 10 |
| `NumberedSet.isEmpty` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:76`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L76) | 7 |
| `NumberedSet.insert` | [`test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact:22`](../../test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact#L22) | 13 |
| `NumberedSet.insertWithoutAdvancing` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:28`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L28) | 5 |
| `NumberedSet.increment` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:32`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L32) | 4 |
| `NumberedSet.decrement` | [`test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact:23`](../../test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact#L23) | 3 |
| `NumberedSet.raiseTo` | [`test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact:26`](../../test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact#L26) | 6 |
| `NumberedSet.lowerTo` | [`test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact:28`](../../test-contracts/stdlib/numbered_set/backwards_numbers/numbered_set_backwards_numbers.compact#L28) | 4 |
| `NumberedSet.remove` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:52`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L52) | 3 |
| `NumberedSet.resetToDefault` | [`test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact:56`](../../test-contracts/stdlib/numbered_set/circuit_arguments/numbered_set_circuit_arguments.compact#L56) | 5 |
| `NumberedSet.insertCoin` | [`test-contracts/stdlib/numbered_set/insert_coin/numbered_set_insert_coin.compact:28`](../../test-contracts/stdlib/numbered_set/insert_coin/numbered_set_insert_coin.compact#L28) | 3 |
| `Map.resetToDefault` | [`test-contracts/stdlib/map/bytes_key/map_bytes_key.compact:35`](../../test-contracts/stdlib/map/bytes_key/map_bytes_key.compact#L35) | 5 |
| `Map.isEmpty` | [`test-contracts/primitives/boolean/conditional/lambda_if_statement_as_argument/conditional_lambda_if_statement_as_argument.compact:24`](../../test-contracts/primitives/boolean/conditional/lambda_if_statement_as_argument/conditional_lambda_if_statement_as_argument.compact#L24) | 10 |
| `Map.size` | [`test-contracts/primitives/vector/slice/non_constant_index/vector_slice_non_constant_index.compact:21`](../../test-contracts/primitives/vector/slice/non_constant_index/vector_slice_non_constant_index.compact#L21) | 17 |
| `Map.member` | [`test-contracts/stdlib/map/bytes_key/map_bytes_key.compact:31`](../../test-contracts/stdlib/map/bytes_key/map_bytes_key.compact#L31) | 9 |
| `Map.lookup` | [`test-contracts/keywords/disclose/ledger_read_argument_undisclosed/disclose_ledger_read_argument_undisclosed.compact:22`](../../test-contracts/keywords/disclose/ledger_read_argument_undisclosed/disclose_ledger_read_argument_undisclosed.compact#L22) | 30 |
| `Map.insert` | [`test-contracts/keywords/type/new_type_of_nested_adt/type_new_type_of_nested_adt.compact:27`](../../test-contracts/keywords/type/new_type_of_nested_adt/type_new_type_of_nested_adt.compact#L27) | 15 |
| `Map.insertDefault` | [`test-contracts/stdlib/historic_merkle_tree/deep_default/historic_merkle_tree_deep_default.compact:44`](../../test-contracts/stdlib/historic_merkle_tree/deep_default/historic_merkle_tree_deep_default.compact#L44) | 8 |
| `Map.remove` | [`test-contracts/keywords/disclose/ledger_remove_argument_undisclosed/disclose_ledger_remove_argument_undisclosed.compact:22`](../../test-contracts/keywords/disclose/ledger_remove_argument_undisclosed/disclose_ledger_remove_argument_undisclosed.compact#L22) | 7 |
| `Map.insertCoin` | [`test-contracts/stdlib/map/insert_coin/map_insert_coin.compact:29`](../../test-contracts/stdlib/map/insert_coin/map_insert_coin.compact#L29) | 2 |
| `List.resetToDefault` | [`test-contracts/stdlib/list/bytes_element/list_bytes_element.compact:39`](../../test-contracts/stdlib/list/bytes_element/list_bytes_element.compact#L39) | 13 |
| `List.isEmpty` | [`test-contracts/stdlib/list/bytes_element/list_bytes_element.compact:24`](../../test-contracts/stdlib/list/bytes_element/list_bytes_element.compact#L24) | 33 |
| `List.length` | [`test-contracts/stdlib/list/bytes_element/list_bytes_element.compact:25`](../../test-contracts/stdlib/list/bytes_element/list_bytes_element.compact#L25) | 66 |
| `List.head` | [`test-contracts/keywords/if/branches_write_ledger/if_branches_write_ledger.compact:49`](../../test-contracts/keywords/if/branches_write_ledger/if_branches_write_ledger.compact#L49) | 94 |
| `List.popFront` | [`test-contracts/stdlib/list/bytes_element/list_bytes_element.compact:35`](../../test-contracts/stdlib/list/bytes_element/list_bytes_element.compact#L35) | 22 |
| `List.pushFront` | [`test-contracts/keywords/if/branches_write_ledger/if_branches_write_ledger.compact:48`](../../test-contracts/keywords/if/branches_write_ledger/if_branches_write_ledger.compact#L48) | 37 |
| `List.pushFrontCoin` | [`test-contracts/keywords/include/source_path_in_file_name/lib/inc'+(globalThis.injected=1)+'${(globalThis.injected=1)}.compact:61`](../../test-contracts/keywords/include/source_path_in_file_name/lib/inc'+(globalThis.injected=1)+'${(globalThis.injected=1)}.compact#L61) | 3 |
| `MerkleTree.resetToDefault` | [`test-contracts/stdlib/merkle_tree/deep_default/merkle_tree_deep_default.compact:38`](../../test-contracts/stdlib/merkle_tree/deep_default/merkle_tree_deep_default.compact#L38) | 5 |
| `MerkleTree.isFull` | [`test-contracts/stdlib/merkle_tree/is_full/merkle_tree_is_full.compact:25`](../../test-contracts/stdlib/merkle_tree/is_full/merkle_tree_is_full.compact#L25) | 5 |
| `MerkleTree.checkRoot` | [`test-contracts/stdlib/merkle_tree/check_root/merkle_tree_check_root.compact:27`](../../test-contracts/stdlib/merkle_tree/check_root/merkle_tree_check_root.compact#L27) | 2 |
| `MerkleTree.insert` | [`test-contracts/stdlib/merkle_tree/check_root/merkle_tree_check_root.compact:23`](../../test-contracts/stdlib/merkle_tree/check_root/merkle_tree_check_root.compact#L23) | 10 |
| `MerkleTree.insertIndex` | [`test-contracts/stdlib/merkle_tree/depth_bounds/merkle_tree_depth_bounds.compact:27`](../../test-contracts/stdlib/merkle_tree/depth_bounds/merkle_tree_depth_bounds.compact#L27) | 5 |
| `MerkleTree.insertHash` | [`test-contracts/stdlib/merkle_tree/insert_variants/merkle_tree_insert_variants.compact:28`](../../test-contracts/stdlib/merkle_tree/insert_variants/merkle_tree_insert_variants.compact#L28) | 2 |
| `MerkleTree.insertHashIndex` | [`test-contracts/stdlib/merkle_tree/insert_variants/merkle_tree_insert_variants.compact:32`](../../test-contracts/stdlib/merkle_tree/insert_variants/merkle_tree_insert_variants.compact#L32) | 1 |
| `MerkleTree.insertIndexDefault` | [`test-contracts/stdlib/merkle_tree/insert_variants/merkle_tree_insert_variants.compact:36`](../../test-contracts/stdlib/merkle_tree/insert_variants/merkle_tree_insert_variants.compact#L36) | 1 |
| `HistoricMerkleTree.resetToDefault` | [`test-contracts/stdlib/historic_merkle_tree/deep_default/historic_merkle_tree_deep_default.compact:38`](../../test-contracts/stdlib/historic_merkle_tree/deep_default/historic_merkle_tree_deep_default.compact#L38) | 4 |
| `HistoricMerkleTree.isFull` | [`test-contracts/stdlib/historic_merkle_tree/is_full/historic_merkle_tree_is_full.compact:25`](../../test-contracts/stdlib/historic_merkle_tree/is_full/historic_merkle_tree_is_full.compact#L25) | 3 |
| `HistoricMerkleTree.checkRoot` | [`test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact:27`](../../test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact#L27) | 3 |
| `HistoricMerkleTree.insert` | [`test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact:23`](../../test-contracts/stdlib/historic_merkle_tree/check_root/historic_merkle_tree_check_root.compact#L23) | 10 |
| `HistoricMerkleTree.insertIndex` | [`test-contracts/stdlib/historic_merkle_tree/depth_bounds/historic_merkle_tree_depth_bounds.compact:27`](../../test-contracts/stdlib/historic_merkle_tree/depth_bounds/historic_merkle_tree_depth_bounds.compact#L27) | 4 |
| `HistoricMerkleTree.insertHash` | [`test-contracts/stdlib/historic_merkle_tree/insert_variants/historic_merkle_tree_insert_variants.compact:29`](../../test-contracts/stdlib/historic_merkle_tree/insert_variants/historic_merkle_tree_insert_variants.compact#L29) | 1 |
| `HistoricMerkleTree.insertHashIndex` | [`test-contracts/stdlib/historic_merkle_tree/insert_variants/historic_merkle_tree_insert_variants.compact:33`](../../test-contracts/stdlib/historic_merkle_tree/insert_variants/historic_merkle_tree_insert_variants.compact#L33) | 1 |
| `HistoricMerkleTree.insertIndexDefault` | [`test-contracts/stdlib/historic_merkle_tree/insert_variants/historic_merkle_tree_insert_variants.compact:37`](../../test-contracts/stdlib/historic_merkle_tree/insert_variants/historic_merkle_tree_insert_variants.compact#L37) | 1 |
| `HistoricMerkleTree.resetHistory` | [`test-contracts/stdlib/historic_merkle_tree/reset_history/historic_merkle_tree_reset_history.compact:26`](../../test-contracts/stdlib/historic_merkle_tree/reset_history/historic_merkle_tree_reset_history.compact#L26) | 1 |

## Event types — 3/11 covered

Declared in `compiler sources — declare-event-type`.

| name | first usage | uses |
|---|---|---:|
| `ShieldedSpend` | [`test-contracts/keywords/constructor/cannot_emit_via_fold/constructor_cannot_emit_via_fold.compact:19`](../../test-contracts/keywords/constructor/cannot_emit_via_fold/constructor_cannot_emit_via_fold.compact#L19) | 6 |
| `ShieldedReceive` | **no fixture** | 0 |
| `ShieldedMint` | **no fixture** | 0 |
| `ShieldedBurn` | **no fixture** | 0 |
| `UnshieldedSpend` | **no fixture** | 0 |
| `UnshieldedReceive` | **no fixture** | 0 |
| `UnshieldedMint` | **no fixture** | 0 |
| `UnshieldedBurn` | **no fixture** | 0 |
| `Paused` | [`test-contracts/keywords/emit/result_is_unit/emit_result_is_unit.compact:19`](../../test-contracts/keywords/emit/result_is_unit/emit_result_is_unit.compact#L19) | 2 |
| `Unpaused` | **no fixture** | 0 |
| `Misc` | [`test-contracts/stdlib/jubjub/scalar/serialize/event/jubjub_scalar_serialize_event.compact:24`](../../test-contracts/stdlib/jubjub/scalar/serialize/event/jubjub_scalar_serialize_event.compact#L24) | 2 |

## Native circuits and witnesses — 18/27 covered

Declared in `compiler sources — declare-native-entry`.

| name | first usage | uses |
|---|---|---:|
| `transientHash` | [`test-contracts/stdlib/transient_hash/anative_types/transient_hash_anative_types.compact:32`](../../test-contracts/stdlib/transient_hash/anative_types/transient_hash_anative_types.compact#L32) | 14 |
| `transientCommit` | [`test-contracts/stdlib/transient_commit/anative_types/transient_commit_anative_types.compact:32`](../../test-contracts/stdlib/transient_commit/anative_types/transient_commit_anative_types.compact#L32) | 14 |
| `persistentHash` | [`test-contracts/stdlib/jubjub/scalar/keygen_without_jubjub_input_derived_point/jubjub_scalar_keygen_without_jubjub_input_derived_point.compact:21`](../../test-contracts/stdlib/jubjub/scalar/keygen_without_jubjub_input_derived_point/jubjub_scalar_keygen_without_jubjub_input_derived_point.compact#L21) | 62 |
| `persistentCommit` | [`test-contracts/stdlib/persistent_commit/anative_types/persistent_commit_anative_types.compact:32`](../../test-contracts/stdlib/persistent_commit/anative_types/persistent_commit_anative_types.compact#L32) | 13 |
| `degradeToTransient` | [`test-contracts/stdlib/jubjub/scalar/keygen_without_jubjub_input_derived_point/jubjub_scalar_keygen_without_jubjub_input_derived_point.compact:21`](../../test-contracts/stdlib/jubjub/scalar/keygen_without_jubjub_input_derived_point/jubjub_scalar_keygen_without_jubjub_input_derived_point.compact#L21) | 2 |
| `upgradeFromTransient` | [`test-contracts/stdlib/upgrade_from_transient/semantics/upgrade_from_transient_semantics.compact:20`](../../test-contracts/stdlib/upgrade_from_transient/semantics/upgrade_from_transient_semantics.compact#L20) | 1 |
| `keccak256` | [`test-contracts/stdlib/jubjub/scalar/keygen_without_jubjub_input/jubjub_scalar_keygen_without_jubjub_input.compact:21`](../../test-contracts/stdlib/jubjub/scalar/keygen_without_jubjub_input/jubjub_scalar_keygen_without_jubjub_input.compact#L21) | 66 |
| `sha512` | **no fixture** | 0 |
| `neg` | **no fixture** | 0 |
| `inv` | **no fixture** | 0 |
| `jubjubPointX` | [`test-contracts/stdlib/jubjub/point/x_coordinate/jubjub_point_x_coordinate.compact:20`](../../test-contracts/stdlib/jubjub/point/x_coordinate/jubjub_point_x_coordinate.compact#L20) | 1 |
| `jubjubPointY` | [`test-contracts/stdlib/jubjub/point/y_coordinate/jubjub_point_y_coordinate.compact:20`](../../test-contracts/stdlib/jubjub/point/y_coordinate/jubjub_point_y_coordinate.compact#L20) | 1 |
| `ecAdd` | [`test-contracts/stdlib/jubjub/point/add/jubjub_point_add.compact:20`](../../test-contracts/stdlib/jubjub/point/add/jubjub_point_add.compact#L20) | 1 |
| `ecNeg` | [`test-contracts/stdlib/jubjub/point/negate/jubjub_point_negate.compact:20`](../../test-contracts/stdlib/jubjub/point/negate/jubjub_point_negate.compact#L20) | 1 |
| `ecMul` | [`test-contracts/stdlib/jubjub/point/multiply/jubjub_point_multiply.compact:20`](../../test-contracts/stdlib/jubjub/point/multiply/jubjub_point_multiply.compact#L20) | 1 |
| `ecMulGenerator` | [`test-contracts/stdlib/jubjub/scalar/casts/from_boolean_and_enum/jubjub_scalar_casts_from_boolean_and_enum.compact:43`](../../test-contracts/stdlib/jubjub/scalar/casts/from_boolean_and_enum/jubjub_scalar_casts_from_boolean_and_enum.compact#L43) | 4 |
| `hashToCurve` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:32`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L32) | 13 |
| `constructJubjubPoint` | [`test-contracts/stdlib/jubjub/point/construct/jubjub_point_construct.compact:20`](../../test-contracts/stdlib/jubjub/point/construct/jubjub_point_construct.compact#L20) | 1 |
| `secp256k1PointX` | **no fixture** | 0 |
| `secp256k1PointY` | **no fixture** | 0 |
| `secp256r1PointX` | **no fixture** | 0 |
| `secp256r1PointY` | **no fixture** | 0 |
| `curve25519PointX` | **no fixture** | 0 |
| `curve25519PointY` | **no fixture** | 0 |
| `ownPublicKey` | [`test-contracts/keywords/circuit/exported_classification/circuit_exported_classification.compact:73`](../../test-contracts/keywords/circuit/exported_classification/circuit_exported_classification.compact#L73) | 4 |
| `createZswapInput` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_input/constructor_cannot_call_create_zswap_input.compact:19`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_input/constructor_cannot_call_create_zswap_input.compact#L19) | 2 |
| `createZswapOutput` | [`test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact:19`](../../test-contracts/keywords/constructor/cannot_call_create_zswap_output/constructor_cannot_call_create_zswap_output.compact#L19) | 2 |

## Native types — 11/11 covered

Declared in `compiler sources — declare-native-type`.

| name | first usage | uses |
|---|---|---:|
| `JubjubScalar` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:20`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L20) | 80 |
| `JubjubPoint` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:24`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L24) | 41 |
| `Curve25519Base` | [`test-contracts/stdlib/curve25519/base/casts/to_boolean/curve25519_base_casts_to_boolean.compact:20`](../../test-contracts/stdlib/curve25519/base/casts/to_boolean/curve25519_base_casts_to_boolean.compact#L20) | 20 |
| `Curve25519Scalar` | [`test-contracts/stdlib/curve25519/default/maybe_either/curve25519_default_maybe_either.compact:20`](../../test-contracts/stdlib/curve25519/default/maybe_either/curve25519_default_maybe_either.compact#L20) | 22 |
| `Curve25519Point` | [`test-contracts/stdlib/curve25519/default/maybe_either/curve25519_default_maybe_either.compact:18`](../../test-contracts/stdlib/curve25519/default/maybe_either/curve25519_default_maybe_either.compact#L18) | 38 |
| `Secp256k1Base` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:56`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L56) | 23 |
| `Secp256k1Scalar` | [`test-contracts/stdlib/foreign_field/self_subtract/foreign_field_self_subtract.compact:18`](../../test-contracts/stdlib/foreign_field/self_subtract/foreign_field_self_subtract.compact#L18) | 26 |
| `Secp256k1Point` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:21`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L21) | 38 |
| `Secp256r1Base` | [`test-contracts/stdlib/foreign_field/self_subtract/foreign_field_self_subtract.compact:20`](../../test-contracts/stdlib/foreign_field/self_subtract/foreign_field_self_subtract.compact#L20) | 19 |
| `Secp256r1Scalar` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:66`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L66) | 15 |
| `Secp256r1Point` | [`test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact:61`](../../test-contracts/stdlib/hash_to_curve/anative_types/hash_to_curve_anative_types.compact#L61) | 27 |

## Inline entries — 2/2 covered

Declared in `compiler sources — declare-inline-entry`.

| name | first usage | uses |
|---|---|---:|
| `serialize` | [`test-contracts/stdlib/jubjub/scalar/serialize/basic/jubjub_scalar_serialize_basic.compact:25`](../../test-contracts/stdlib/jubjub/scalar/serialize/basic/jubjub_scalar_serialize_basic.compact#L25) | 38 |
| `deserialize` | [`test-contracts/stdlib/jubjub/scalar/serialize/basic/jubjub_scalar_serialize_basic.compact:26`](../../test-contracts/stdlib/jubjub/scalar/serialize/basic/jubjub_scalar_serialize_basic.compact#L26) | 42 |

## What this does and does not show

- **Used is not tested.** A usage site proves a fixture mentions the name. Whether it is meaningfully exercised depends on that fixture's assertions.
- **Names are matched as words**, after comments and string literals are removed. A local variable sharing a standard-library name would still count.
- **Generic instantiations are not separated** — `some<Field>` and `some<Bytes<32>>` are one entry.
