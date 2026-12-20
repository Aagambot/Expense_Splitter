const request = require('supertest');
const app = require('../../src/app');
const { connectTestDB, clearTestDB, closeTestDB } = require('../helpers/db');

describe('Expense Splitter API integration tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  async function registerUser(name, email, password = 'password123') {
    const res = await request(app).post('/api/auth/register').send({ name, email, password });
    return res;
  }

  describe('Auth endpoints', () => {
    it('registers, prevents duplicate email (409), logs in, and resolves /me', async () => {
      const regRes = await registerUser('Alice', 'alice@example.com');
      expect(regRes.status).toBe(201);
      expect(regRes.body.token).toBeTruthy();
      expect(regRes.body.user.email).toBe('alice@example.com');
      expect(regRes.body.user.passwordHash).toBeUndefined();

      const dupRes = await registerUser('Alice 2', 'ALICE@example.com');
      expect(dupRes.status).toBe(409);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'password123' });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.token).toBeTruthy();

      const badLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'wrongpassword' });
      expect(badLogin.status).toBe(401);

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.name).toBe('Alice');

      const unauthRes = await request(app).get('/api/auth/me');
      expect(unauthRes.status).toBe(401);
    });
  });

  describe('Groups, Expenses, Balances, and Settlements flow', () => {
    it('enforces membership authorization (403), split validation (400), creator-only edit/delete, and full settlement to zero', async () => {
      const alice = (await registerUser('Alice', 'alice@example.com')).body;
      const bob = (await registerUser('Bob', 'bob@example.com')).body;
      const charlie = (await registerUser('Charlie', 'charlie@example.com')).body;
      const outsider = (await registerUser('Outsider', 'outsider@example.com')).body;

      // Create group
      const createGroupRes = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ name: 'Goa Trip' });
      expect(createGroupRes.status).toBe(201);
      const groupId = createGroupRes.body.group._id;

      // Add members
      const missingUserRes = await request(app)
        .post(`/api/groups/${groupId}/members`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ email: 'nobody@example.com' });
      expect(missingUserRes.status).toBe(404);

      const addBob = await request(app)
        .post(`/api/groups/${groupId}/members`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ email: 'bob@example.com' });
      expect(addBob.status).toBe(200);

      const dupMember = await request(app)
        .post(`/api/groups/${groupId}/members`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ email: 'bob@example.com' });
      expect(dupMember.status).toBe(409);

      await request(app)
        .post(`/api/groups/${groupId}/members`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ email: 'charlie@example.com' });

      // Non-member accessing group returns 403
      const outsiderGroupRes = await request(app)
        .get(`/api/groups/${groupId}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderGroupRes.status).toBe(403);

      // Exact split mismatch returns 400
      const badExactRes = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Bad dinner',
          amount: 500,
          paidBy: alice.user._id,
          splitType: 'exact',
          splits: [
            { user: alice.user._id, amount: 200 },
            { user: bob.user._id, amount: 200 },
          ],
        });
      expect(badExactRes.status).toBe(400);

      // Valid equal expense: Alice pays 900 for Alice, Bob, Charlie
      const exp1Res = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Hotel',
          amount: 900,
          paidBy: alice.user._id,
          splitType: 'equal',
          participants: [alice.user._id, bob.user._id, charlie.user._id],
        });
      expect(exp1Res.status).toBe(201);

      // Valid equal expense: Bob pays 300 for Alice, Bob, Charlie
      const exp2Res = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({
          description: 'Cab',
          amount: 300,
          paidBy: bob.user._id,
          splitType: 'equal',
          participants: [alice.user._id, bob.user._id, charlie.user._id],
        });
      expect(exp2Res.status).toBe(201);

      // Non-creator cannot edit or delete Bob's expense
      const forbiddenEdit = await request(app)
        .put(`/api/expenses/${exp2Res.body.expense._id}`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Tampered',
          amount: 300,
          paidBy: bob.user._id,
          splitType: 'equal',
          participants: [alice.user._id, bob.user._id],
        });
      expect(forbiddenEdit.status).toBe(403);

      const forbiddenDelete = await request(app)
        .delete(`/api/expenses/${exp2Res.body.expense._id}`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(forbiddenDelete.status).toBe(403);

      // Check newest-first expense listing
      const listExpRes = await request(app)
        .get(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(listExpRes.status).toBe(200);
      expect(listExpRes.body.expenses[0].description).toBe('Cab');
      expect(listExpRes.body.expenses[1].description).toBe('Hotel');

      // Check balances & simplified payments (Alice +500, Bob -100, Charlie -400)
      const balRes = await request(app)
        .get(`/api/groups/${groupId}/balances`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(balRes.status).toBe(200);
      expect(balRes.body.simplifiedPayments.length).toBe(2);

      // Uninvolved third member cannot record settlement between Charlie and Alice (403)
      const thirdPartySettle = await request(app)
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({
          from: charlie.user._id,
          to: alice.user._id,
          amount: 400,
        });
      expect(thirdPartySettle.status).toBe(403);

      // FR-20: Overpayment rejected with 400
      const overpayRes = await request(app)
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${charlie.token}`)
        .send({
          from: charlie.user._id,
          to: alice.user._id,
          amount: 401,
        });
      expect(overpayRes.status).toBe(400);

      // Record both suggested settlements
      const settle1 = await request(app)
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${charlie.token}`)
        .send({
          from: charlie.user._id,
          to: alice.user._id,
          amount: 400,
        });
      expect(settle1.status).toBe(201);

      const settle2 = await request(app)
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          from: bob.user._id,
          to: alice.user._id,
          amount: 100,
        });
      expect(settle2.status).toBe(201);

      // Verify all balances are now 0 and settlements history is populated
      const finalBalRes = await request(app)
        .get(`/api/groups/${groupId}/balances`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(finalBalRes.status).toBe(200);
      expect(finalBalRes.body.balances.every((b) => b.netBalance === 0)).toBe(true);
      expect(finalBalRes.body.simplifiedPayments).toEqual([]);
      expect(finalBalRes.body.settlements.length).toBe(2);

      // Creator can edit & delete own expense (create temp expense and delete)
      const tempExp = await request(app)
        .post(`/api/groups/${groupId}/expenses`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Temp',
          amount: 100,
          paidBy: alice.user._id,
          splitType: 'equal',
          participants: [alice.user._id, bob.user._id],
        });
      expect(tempExp.status).toBe(201);

      const editRes = await request(app)
        .put(`/api/expenses/${tempExp.body.expense._id}`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Temp Updated',
          amount: 200,
          paidBy: alice.user._id,
          splitType: 'exact',
          splits: [
            { user: alice.user._id, amount: 50 },
            { user: bob.user._id, amount: 150 },
          ],
        });
      expect(editRes.status).toBe(200);
      expect(editRes.body.expense.description).toBe('Temp Updated');

      const delRes = await request(app)
        .delete(`/api/expenses/${tempExp.body.expense._id}`)
        .set('Authorization', `Bearer ${alice.token}`);
      expect(delRes.status).toBe(204);
    });

    it('returns dashboard summary, distributes 1000/3 remainder via API, and rejects invalid IDs or non-member payers', async () => {
      const alice = (await registerUser('Alice', 'alice2@example.com')).body;
      const bob = (await registerUser('Bob', 'bob2@example.com')).body;
      const charlie = (await registerUser('Charlie', 'charlie2@example.com')).body;
      const outsider = (await registerUser('Outsider', 'outsider2@example.com')).body;

      const grp = (
        await request(app)
          .post('/api/groups')
          .set('Authorization', `Bearer ${alice.token}`)
          .send({ name: 'Flat 4B' })
      ).body.group;

      await request(app)
        .post(`/api/groups/${grp._id}/members`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ email: 'bob2@example.com' });
      await request(app)
        .post(`/api/groups/${grp._id}/members`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ email: 'charlie2@example.com' });

      // Invalid ObjectId returns 400
      const badIdRes = await request(app)
        .get('/api/groups/not-an-id')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(badIdRes.status).toBe(400);

      // Outsider creating expense returns 403
      const outsiderExpRes = await request(app)
        .post(`/api/groups/${grp._id}/expenses`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({
          description: 'Hack',
          amount: 300,
          paidBy: outsider.user._id,
          splitType: 'equal',
          participants: [alice.user._id],
        });
      expect(outsiderExpRes.status).toBe(403);

      // Non-member payer returns 400
      const badPayerRes = await request(app)
        .post(`/api/groups/${grp._id}/expenses`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Bad payer',
          amount: 300,
          paidBy: outsider.user._id,
          splitType: 'equal',
          participants: [alice.user._id, bob.user._id],
        });
      expect(badPayerRes.status).toBe(400);

      // 1000 paise split equally among 3 gives 334, 333, 333
      const splitRes = await request(app)
        .post(`/api/groups/${grp._id}/expenses`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({
          description: 'Groceries',
          amount: 1000,
          paidBy: alice.user._id,
          splitType: 'equal',
          participants: [bob.user._id, charlie.user._id, alice.user._id],
        });
      expect(splitRes.status).toBe(201);
      expect(splitRes.body.expense.splits.map((s) => s.amount)).toEqual([334, 333, 333]);

      // Dashboard summary reflects Alice is owed 667 (334 + 333)
      const listRes = await request(app)
        .get('/api/groups')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.summary).toEqual({
        totalOwed: 0,
        totalOwedToYou: 667,
        netBalance: 667,
      });
      expect(listRes.body.groups[0].myNetBalance).toBe(667);
    });
  });
});
