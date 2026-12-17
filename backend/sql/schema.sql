-- Automotive Digital Project — SSOT v1.0
-- MySQL 8.0.16+ / InnoDB / utf8mb4. Run once on a fresh database.
CREATE DATABASE IF NOT EXISTS automotive_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE automotive_db;

CREATE TABLE IF NOT EXISTS users (
  user_id INT NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id), UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
  vehicle_id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  vehicle_name VARCHAR(100) NOT NULL,
  vehicle_type VARCHAR(50) NOT NULL,
  license_plate VARCHAR(20) NOT NULL,
  brand VARCHAR(100) NULL,
  model VARCHAR(100) NULL,
  manufacture_year SMALLINT NULL,
  purchase_price DECIMAL(15,0) NOT NULL DEFAULT 0,
  fuel_consumption DECIMAL(8,3) NULL,
  electric_consumption DECIMAL(8,3) NULL,
  battery_capacity DECIMAL(8,3) NULL,
  odometer DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (vehicle_id),
  UNIQUE KEY uq_vehicle_user_plate (user_id, license_plate),
  UNIQUE KEY uq_vehicle_id_user (vehicle_id, user_id),
  KEY ix_vehicles_user (user_id),
  CONSTRAINT fk_vehicles_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_vehicle_type CHECK (vehicle_type IN ('Xăng','Điện')),
  CONSTRAINT ck_vehicle_price CHECK (purchase_price >= 0),
  CONSTRAINT ck_vehicle_odometer CHECK (odometer >= 0),
  CONSTRAINT ck_vehicle_fuel CHECK (fuel_consumption IS NULL OR fuel_consumption > 0),
  CONSTRAINT ck_vehicle_electric CHECK (electric_consumption IS NULL OR electric_consumption > 0),
  CONSTRAINT ck_vehicle_battery CHECK (battery_capacity IS NULL OR battery_capacity > 0),
  CONSTRAINT ck_vehicle_year CHECK (manufacture_year IS NULL OR manufacture_year BETWEEN 1900 AND 2100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trips (
  trip_id INT NOT NULL AUTO_INCREMENT,
  vehicle_id INT NOT NULL,
  user_id INT NOT NULL,
  start_location VARCHAR(255) NOT NULL,
  end_location VARCHAR(255) NOT NULL,
  start_time DATETIME NOT NULL,
  end_time DATETIME NOT NULL,
  distance DECIMAL(12,2) NOT NULL,
  start_odometer DECIMAL(12,2) NULL,
  end_odometer DECIMAL(12,2) NULL,
  note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (trip_id),
  UNIQUE KEY uq_trip_id_user (trip_id,user_id),
  KEY ix_trips_user_vehicle_time (user_id,vehicle_id,start_time),
  CONSTRAINT fk_trips_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT fk_trips_vehicle_user FOREIGN KEY (vehicle_id,user_id) REFERENCES vehicles(vehicle_id,user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_trip_distance CHECK (distance >= 0),
  CONSTRAINT ck_trip_time CHECK (end_time >= start_time),
  CONSTRAINT ck_trip_odo_pair CHECK ((start_odometer IS NULL AND end_odometer IS NULL) OR (start_odometer IS NOT NULL AND end_odometer IS NOT NULL)),
  CONSTRAINT ck_trip_odo_order CHECK (start_odometer IS NULL OR end_odometer >= start_odometer),
  CONSTRAINT ck_trip_distance_odo CHECK (start_odometer IS NULL OR ABS(distance - (end_odometer-start_odometer)) < 0.011)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS expenses (
  expense_id INT NOT NULL AUTO_INCREMENT,
  trip_id INT NOT NULL,
  user_id INT NOT NULL,
  expense_type VARCHAR(100) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  description TEXT NULL,
  quantity DECIMAL(12,3) NULL,
  unit_price DECIMAL(12,2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (expense_id),
  KEY ix_expenses_trip_user (trip_id,user_id),
  CONSTRAINT fk_expenses_trip_user FOREIGN KEY (trip_id,user_id) REFERENCES trips(trip_id,user_id) ON DELETE RESTRICT,
  CONSTRAINT fk_expenses_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_expense_type CHECK (expense_type IN ('Xăng','Sạc điện','Cầu đường','Gửi xe','Bảo dưỡng','Khác')),
  CONSTRAINT ck_expense_amount CHECK (amount > 0 AND amount = FLOOR(amount) AND amount <= 9999999999),
  CONSTRAINT ck_expense_quantity CHECK (quantity IS NULL OR quantity > 0),
  CONSTRAINT ck_expense_unit_price CHECK (unit_price IS NULL OR unit_price > 0),
  CONSTRAINT ck_expense_quantity_pair CHECK ((quantity IS NULL AND unit_price IS NULL) OR (quantity IS NOT NULL AND unit_price IS NOT NULL)),
  CONSTRAINT ck_expense_quantity_amount CHECK (quantity IS NULL OR amount = ROUND(quantity * unit_price))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS settlements (
  settlement_id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  trip_id INT NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finalized_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (settlement_id),
  UNIQUE KEY uq_settlement_trip (trip_id),
  UNIQUE KEY uq_settlement_id_user (settlement_id,user_id),
  CONSTRAINT fk_settlement_trip_user FOREIGN KEY (trip_id,user_id) REFERENCES trips(trip_id,user_id) ON DELETE RESTRICT,
  CONSTRAINT fk_settlement_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_settlement_status CHECK (status IN ('DRAFT','FINAL')),
  CONSTRAINT ck_settlement_total CHECK (total_amount >= 0 AND total_amount = FLOOR(total_amount) AND total_amount <= 9999999999),
  CONSTRAINT ck_settlement_finalized CHECK ((status='DRAFT' AND finalized_at IS NULL) OR (status='FINAL' AND finalized_at IS NOT NULL))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS scenarios (
  scenario_id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  scenario_name VARCHAR(150) NOT NULL,
  annual_distance DECIMAL(12,2) NOT NULL,
  ownership_years SMALLINT NOT NULL,
  discount_rate DECIMAL(8,5) NOT NULL,
  ice_inputs JSON NOT NULL,
  bev_inputs JSON NOT NULL,
  usage_inputs JSON NOT NULL,
  result_json JSON NULL,
  engine_version VARCHAR(30) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (scenario_id), KEY ix_scenarios_user (user_id),
  CONSTRAINT fk_scenarios_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_scenario_distance CHECK (annual_distance >= 0),
  CONSTRAINT ck_scenario_years CHECK (ownership_years > 0 AND ownership_years <= 10),
  CONSTRAINT ck_scenario_discount CHECK (discount_rate >= 0)
) ENGINE=InnoDB;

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
