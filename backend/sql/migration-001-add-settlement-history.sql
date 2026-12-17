-- Optional migration for an existing SSOT v1.0 database where settlement_history is absent.
CREATE TABLE IF NOT EXISTS settlement_history (
  history_id INT NOT NULL AUTO_INCREMENT,
  settlement_id INT NOT NULL,
  user_id INT NOT NULL,
  action VARCHAR(20) NOT NULL,
  old_status VARCHAR(30) NULL,
  new_status VARCHAR(30) NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (history_id), KEY ix_settlement_history_settlement (settlement_id,user_id,created_at),
  CONSTRAINT fk_history_settlement_user FOREIGN KEY (settlement_id,user_id) REFERENCES settlements(settlement_id,user_id) ON DELETE RESTRICT,
  CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_history_action CHECK (action IN ('FINALIZE','REOPEN')),
  CONSTRAINT ck_history_new_status CHECK (new_status IN ('DRAFT','FINAL')),
  CONSTRAINT ck_history_total CHECK (total_amount >= 0 AND total_amount = FLOOR(total_amount))
) ENGINE=InnoDB;
