import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Base from './models/Base.js';
import User from './models/User.js';
import Asset from './models/Asset.js';
import Purchase from './models/Purchase.js';
import Transfer from './models/Transfer.js';
import Assignment from './models/Assignment.js';
import StockHistory from './models/StockHistory.js';

dotenv.config();

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Reset all sample collections for a clean, repeatable student demo
    await Promise.all([
      StockHistory.deleteMany({}),
      Assignment.deleteMany({}),
      Transfer.deleteMany({}),
      Purchase.deleteMany({}),
      Asset.deleteMany({}),
      User.deleteMany({}),
      Base.deleteMany({}),
    ]);

    // 1. 3 Bases
    const [alpha, bravo, charlie] = await Base.insertMany([
      { name: 'Base Alpha', code: 'ALPHA', location: 'Northern Sector' },
      { name: 'Base Bravo', code: 'BRAVO', location: 'Western Sector' },
      { name: 'Base Charlie', code: 'CHARLIE', location: 'Coastal Sector' },
    ]);

    // 2. 1 Admin + 2 Base Commanders (passwords hashed via User pre('save') hook)
    const admin = await User.create({
      name: 'Col. Arjun Mehta',
      email: 'admin@mams.local',
      password: 'Admin@123',
      role: 'admin',
      base: null,
    });

    const alphaCmd = await User.create({
      name: 'Maj. Rohan Nair',
      email: 'alpha@mams.local',
      password: 'Commander@123',
      role: 'base_commander',
      base: alpha._id,
    });

    const bravoCmd = await User.create({
      name: 'Maj. Kavita Rao',
      email: 'bravo@mams.local',
      password: 'Commander@123',
      role: 'base_commander',
      base: bravo._id,
    });

    // 3. Sample Assets across all 3 bases (includes intentional low-stock items!)
    const assets = await Asset.insertMany([
      {
        name: 'Armored Utility Vehicle',
        sku: 'VEH-AUV-01',
        category: 'Vehicles',
        base: alpha._id,
        unit: 'units',
        quantity: 10,
        assignedQuantity: 2,
        usedQuantity: 0,
        lowStockThreshold: 4,
        notes: 'Patrol fleet',
      },
      {
        name: 'INSAS Service Rifle',
        sku: 'WPN-INS-01',
        category: 'Weapons',
        base: alpha._id,
        unit: 'units',
        quantity: 65,
        assignedQuantity: 15,
        usedQuantity: 0,
        lowStockThreshold: 20,
        notes: 'Standard infantry rifle',
      },
      {
        name: '5.56mm NATO Ammunition',
        sku: 'AMM-556-01',
        category: 'Ammunition',
        base: alpha._id,
        unit: 'rounds',
        quantity: 450,
        assignedQuantity: 0,
        usedQuantity: 800,
        lowStockThreshold: 500, // Low stock!
        notes: 'Training & reserve ammo',
      },
      {
        name: 'Tactical Radio Set',
        sku: 'COM-RAD-01',
        category: 'Comms Gear',
        base: bravo._id,
        unit: 'sets',
        quantity: 32,
        assignedQuantity: 8,
        usedQuantity: 0,
        lowStockThreshold: 10,
        notes: 'Encrypted UHF radio',
      },
      {
        name: 'Ballistic Helmet Mk-II',
        sku: 'PRO-HLM-01',
        category: 'Protective Gear',
        base: bravo._id,
        unit: 'units',
        quantity: 7,
        assignedQuantity: 5,
        usedQuantity: 2,
        lowStockThreshold: 15, // Low stock!
        notes: 'Needs restock before drill',
      },
      {
        name: 'INSAS Service Rifle',
        sku: 'WPN-INS-01',
        category: 'Weapons',
        base: bravo._id,
        unit: 'units',
        quantity: 25,
        assignedQuantity: 0,
        usedQuantity: 0,
        lowStockThreshold: 10,
        notes: 'Transferred reserve batch',
      },
      {
        name: 'Armored Utility Vehicle',
        sku: 'VEH-AUV-01',
        category: 'Vehicles',
        base: charlie._id,
        unit: 'units',
        quantity: 3,
        assignedQuantity: 1,
        usedQuantity: 0,
        lowStockThreshold: 4, // Low stock!
        notes: 'Coastal patrol unit',
      },
      {
        name: 'Tactical Radio Set',
        sku: 'COM-RAD-01',
        category: 'Comms Gear',
        base: charlie._id,
        unit: 'sets',
        quantity: 14,
        assignedQuantity: 0,
        usedQuantity: 0,
        lowStockThreshold: 5,
        notes: 'Harbor relay sets',
      },
    ]);

    const byKey = {};
    for (const a of assets) {
      byKey[`${a.base.toString()}:${a.sku}`] = a;
    }

    const alphaRifle = byKey[`${alpha._id}:WPN-INS-01`];
    const alphaAmmo = byKey[`${alpha._id}:AMM-556-01`];
    const bravoRadio = byKey[`${bravo._id}:COM-RAD-01`];
    const bravoHelmet = byKey[`${bravo._id}:PRO-HLM-01`];
    const charlieVehicle = byKey[`${charlie._id}:VEH-AUV-01`];

    // 4. Sample Purchases
    await Purchase.insertMany([
      {
        asset: alphaRifle._id,
        base: alpha._id,
        quantity: 30,
        unitCost: 950,
        totalCost: 28500,
        supplier: 'Ordnance Factory Board',
        purchaseDate: new Date('2026-12-08'),
        notes: 'December reinforcement',
        createdBy: alphaCmd._id,
      },
      {
        asset: bravoRadio._id,
        base: bravo._id,
        quantity: 20,
        unitCost: 1200,
        totalCost: 24000,
        supplier: 'SignalTech Systems',
        purchaseDate: new Date('2026-12-12'),
        notes: 'Encrypted comms upgrade',
        createdBy: bravoCmd._id,
      },
      {
        asset: charlieVehicle._id,
        base: charlie._id,
        quantity: 2,
        unitCost: 85000,
        totalCost: 170000,
        supplier: 'Bharat Defense Motors',
        purchaseDate: new Date('2026-12-15'),
        notes: 'Coastal patrol expansion',
        createdBy: admin._id,
      },
    ]);

    // 5. Sample Transfers (2 pending so user can test Approve / Reject right away, 1 approved!)
    await Transfer.insertMany([
      {
        sourceAsset: alphaRifle._id,
        fromBase: alpha._id,
        toBase: charlie._id,
        assetName: alphaRifle.name,
        assetSku: alphaRifle.sku,
        quantity: 10,
        status: 'pending',
        requestedBy: admin._id,
        notes: 'Requested for coastal security training',
      },
      {
        sourceAsset: bravoRadio._id,
        fromBase: bravo._id,
        toBase: alpha._id,
        assetName: bravoRadio.name,
        assetSku: bravoRadio.sku,
        quantity: 6,
        status: 'pending',
        requestedBy: alphaCmd._id,
        notes: 'Northern sector relay backup',
      },
      {
        sourceAsset: alphaRifle._id,
        fromBase: alpha._id,
        toBase: bravo._id,
        assetName: alphaRifle.name,
        assetSku: alphaRifle.sku,
        quantity: 20,
        status: 'approved',
        requestedBy: bravoCmd._id,
        decidedBy: alphaCmd._id,
        decidedAt: new Date('2026-12-10'),
        decisionNote: 'Approved for Bravo armory',
        notes: 'Standard rebalancing',
      },
    ]);

    // 6. Sample Assignments
    await Assignment.insertMany([
      {
        asset: alphaRifle._id,
        base: alpha._id,
        personnelName: 'Vikram Singh',
        personnelRank: 'Capt.',
        personnelId: 'IC-40211',
        quantity: 15,
        assignedDate: new Date('2026-12-06'),
        status: 'assigned',
        notes: '1st Recon Squad',
        createdBy: alphaCmd._id,
      },
      {
        asset: alphaAmmo._id,
        base: alpha._id,
        personnelName: 'Dev Patel',
        personnelRank: 'Hav.',
        personnelId: 'OR-12045',
        quantity: 800,
        assignedDate: new Date('2026-12-11'),
        status: 'used',
        statusUpdatedAt: new Date('2026-12-14'),
        notes: 'Winter range qualification',
        createdBy: alphaCmd._id,
      },
      {
        asset: bravoRadio._id,
        base: bravo._id,
        personnelName: 'Ananya Kulkarni',
        personnelRank: 'Lt.',
        personnelId: 'IC-51908',
        quantity: 8,
        assignedDate: new Date('2026-12-09'),
        status: 'assigned',
        notes: 'Border patrol platoon',
        createdBy: bravoCmd._id,
      },
      {
        asset: bravoHelmet._id,
        base: bravo._id,
        personnelName: 'Manoj Tiwari',
        personnelRank: 'Nk.',
        personnelId: 'OR-66210',
        quantity: 5,
        assignedDate: new Date('2026-12-18'),
        status: 'assigned',
        notes: 'Convoy escort team',
        createdBy: bravoCmd._id,
      },
    ]);

    // 7. Sample Stock History (audit trail)
    await StockHistory.insertMany([
      {
        asset: alphaRifle._id,
        assetName: alphaRifle.name,
        assetSku: alphaRifle.sku,
        base: alpha._id,
        action: 'purchase',
        change: 30,
        beforeQuantity: 55,
        afterQuantity: 85,
        details: 'Purchased +30 units from Ordnance Factory Board',
        performedBy: alphaCmd._id,
      },
      {
        asset: alphaRifle._id,
        assetName: alphaRifle.name,
        assetSku: alphaRifle.sku,
        base: alpha._id,
        action: 'transfer_out',
        change: -20,
        beforeQuantity: 85,
        afterQuantity: 65,
        details: 'Approved transfer of 20 units to Base Bravo',
        performedBy: alphaCmd._id,
      },
      {
        asset: bravoRadio._id,
        assetName: bravoRadio.name,
        assetSku: bravoRadio.sku,
        base: bravo._id,
        action: 'purchase',
        change: 20,
        beforeQuantity: 20,
        afterQuantity: 40,
        details: 'Purchased +20 sets from SignalTech Systems',
        performedBy: bravoCmd._id,
      },
      {
        asset: bravoRadio._id,
        assetName: bravoRadio.name,
        assetSku: bravoRadio.sku,
        base: bravo._id,
        action: 'assigned',
        change: -8,
        beforeQuantity: 40,
        afterQuantity: 32,
        details: 'Assigned 8 sets to Lt. Ananya Kulkarni (IC-51908)',
        performedBy: bravoCmd._id,
      },
      {
        asset: alphaAmmo._id,
        assetName: alphaAmmo.name,
        assetSku: alphaAmmo.sku,
        base: alpha._id,
        action: 'used',
        change: 0,
        beforeQuantity: 450,
        afterQuantity: 450,
        details: 'Marked 800 rounds as used by Hav. Dev Patel',
        performedBy: alphaCmd._id,
      },
    ]);

    console.log('Seeded 3 bases, 1 Admin, 2 Base Commanders, 8 sample assets, purchases, transfers, assignments, and history!');
    console.log('Sample login accounts:');
    console.log('  Admin:          admin@mams.local / Admin@123');
    console.log('  Base Alpha Cmd: alpha@mams.local / Commander@123');
    console.log('  Base Bravo Cmd: bravo@mams.local / Commander@123');
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seed();
