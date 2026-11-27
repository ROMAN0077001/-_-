// b v1: g() returns 7. Same public signature in v2 (returns 13) -
// fully allowed by the Compatible upgrade policy (no layout/signature change).
// poke() stores g() result under the module address (stdlib-free design).
// Reading after the upgrade reveals whether transaction execution served
// STALE cached code (7) or fresh code (13).
module mvlabs::b {
    struct Counter has key {
        val: u64,
    }

    public fun g(): u64 {
        7
    }

    public entry fun poke(_account: &signer) acquires Counter {
        let v = g();
        let addr = @mvlabs;
        if (exists<Counter>(addr)) {
            let c = borrow_global_mut<Counter>(addr);
            c.val = v;
        } else {
            move_to(_account, Counter { val: v });
        }
    }

    #[view]
    public fun read(): u64 acquires Counter {
        if (exists<Counter>(@mvlabs)) {
            borrow_global<Counter>(@mvlabs).val
        } else {
            0
        }
    }
}
