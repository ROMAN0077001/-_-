// b v2: g() now returns 13 - same signature, struct layout unchanged.
// Fully compatible with the strictest upgrade policy. If the loader cache
// is not invalidated after this upgrade, transaction execution may still
// serve the v1 code (g() == 7).
module mvlabs::b {
    struct Counter has key {
        val: u64,
    }

    public fun g(): u64 {
        13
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
