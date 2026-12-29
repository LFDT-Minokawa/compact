// This file is part of Compact.
// Copyright (C) 2026 Midnight Foundation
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

// A program can hold several contract types with one name: two modules may each declare a
// `contract C`, and the least upper bound of two of them is a third.

const deployCaller = (chain: TestChain, module: any) => chain.deploy({ module, args: [], initialPrivateState: 0 });

const callFoo = (chain: TestChain, caller: any, ...args: readonly unknown[]): Promise<{ result: any; context: any }> =>
  chain.call({
    module: caller.module,
    address: caller.address,
    witnesses: {},
    privateState: 0,
    circuitId: 'foo',
    args,
  }) as unknown as Promise<{ result: any; context: any }>;

const refusal = async (call: Promise<unknown>) => {
  const error = await call.then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!runtime.ModuleResolutionError.is(error)) {
    throw new Error(`expected a ModuleResolutionError, got ${String(error)}`);
  }
  if (error.failure.kind !== 'NonconformantImplementation') {
    throw new Error(`expected NonconformantImplementation, got ${error.failure.kind}`);
  }
  return { error, failure: error.failure };
};

const LOCATION = /^ {2}contract type: {2}C \((\w+\.compact line \d+ char \d+)\)$/m;

describe('two contract types named C whose circuit a returns different types', () => {
  test('each call is checked against the type it was written against', async () => {
    const chain = new TestChain();
    const field = await chain.deploy({ module: fieldCalleeCode, args: [5n], initialPrivateState: 0 });
    const boolean = await chain.deploy({ module: booleanCalleeCode, args: [true], initialPrivateState: 0 });
    const caller = await deployCaller(chain, resultCallerCode);

    await callFoo(chain, caller, field.encodedAddress, boolean.encodedAddress);

    const ledger = resultCallerCode.ledger(chain.getContractStateOrThrow(caller.address).data);
    expect(ledger.f).toEqual(5n);
    expect(ledger.g).toEqual(true);
  });

  test('a callee of the other type is refused, and the failure shows both signatures', async () => {
    const chain = new TestChain();
    const field = await chain.deploy({ module: fieldCalleeCode, args: [5n], initialPrivateState: 0 });
    // 1 fits a Boolean, so the proof would accept this callee; only the conformance check refuses it.
    const wrong = await chain.deploy({ module: fieldCalleeCode, args: [1n], initialPrivateState: 0 });
    const caller = await deployCaller(chain, resultCallerCode);

    const { error, failure } = await refusal(callFoo(chain, caller, field.encodedAddress, wrong.encodedAddress));

    expect(error.context.calleeAddress).toEqual(wrong.address);
    expect(failure.check).toEqual('ResultType');
    expect(failure.circuitId).toEqual('a');
    expect(error.message).toContain(
      [
        'The module resolved for the callee does not implement contract type C:',
        "circuit 'a' returns a different type.",
        '',
        '  declared:     a(): Boolean',
        '  implemented:  a(): Field',
      ].join('\n'),
    );
  });

  test('the failure says which C by where it was written', async () => {
    const chain = new TestChain();
    const field = await chain.deploy({ module: fieldCalleeCode, args: [5n], initialPrivateState: 0 });
    const boolean = await chain.deploy({ module: booleanCalleeCode, args: [true], initialPrivateState: 0 });
    const caller = await deployCaller(chain, resultCallerCode);

    // each callee where the other belongs
    const first = await refusal(callFoo(chain, caller, boolean.encodedAddress, boolean.encodedAddress));
    const second = await refusal(callFoo(chain, caller, field.encodedAddress, field.encodedAddress));

    const firstLocation = LOCATION.exec(first.error.message)?.[1];
    const secondLocation = LOCATION.exec(second.error.message)?.[1];
    expect(firstLocation).toBeDefined();
    expect(secondLocation).toBeDefined();
    expect(firstLocation).not.toEqual(secondLocation);
    expect(first.error.context.interfaceLocation).toEqual(firstLocation);
    expect(first.error.message).toContain('  declared:     a(): Field\n  implemented:  a(): Boolean');
    expect(second.error.message).toContain('  declared:     a(): Boolean\n  implemented:  a(): Field');
  });
});

describe('two contract types named C with different circuits', () => {
  test('a call through each runs', async () => {
    const chain = new TestChain();
    const left = await chain.deploy({ module: leftCalleeCode, args: [3n], initialPrivateState: 0 });
    const right = await chain.deploy({ module: rightCalleeCode, args: [4n], initialPrivateState: 0 });
    const caller = await deployCaller(chain, disjointCallerCode);

    await callFoo(chain, caller, left.encodedAddress, right.encodedAddress);

    expect(leftCalleeCode.ledger(chain.getContractStateOrThrow(left.address).data).marked).toEqual(true);
    expect(rightCalleeCode.ledger(chain.getContractStateOrThrow(right.address).data).marked).toEqual(true);
  });

  test('a call through their least upper bound asks only for the circuit they share', async () => {
    const chain = new TestChain();
    const left = await chain.deploy({ module: leftCalleeCode, args: [3n], initialPrivateState: 0 });
    const right = await chain.deploy({ module: rightCalleeCode, args: [4n], initialPrivateState: 0 });
    const caller = await deployCaller(chain, boundCallerCode);

    // the bound's call lands on the right callee, which has no `b`
    expect((await callFoo(chain, caller, false, left.encodedAddress, right.encodedAddress)).result).toEqual(4n);
    expect((await callFoo(chain, caller, true, left.encodedAddress, right.encodedAddress)).result).toEqual(3n);
  });

  test('a call through one of the two still asks for all of its circuits', async () => {
    const chain = new TestChain();
    const right = await chain.deploy({ module: rightCalleeCode, args: [4n], initialPrivateState: 0 });
    const caller = await deployCaller(chain, boundCallerCode);

    // `y.b()` goes through the left C, which the right callee does not implement
    const { error, failure } = await refusal(callFoo(chain, caller, true, right.encodedAddress, right.encodedAddress));

    expect(error.context.calleeCircuitId).toEqual('b');
    expect(failure.check).toEqual('Existence');
    expect(failure.circuitId).toEqual('b');
    expect(error.message).toContain("  declared:     b(): []\n  implemented:  no circuit named 'b' (the module provides: a, c)");
  });
});
