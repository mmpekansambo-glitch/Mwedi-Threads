// The yarn catalog, stash, project yarn and fabric stash tables for the PostgreSQL route
// tests, matching lib/db/src/schema. The users and projects tables must
// already exist in the schema.
export function stashTablesSql(isolatedSchema: string): string {
  return `
    CREATE TYPE ${isolatedSchema}.yarn_weight AS ENUM ('lace', 'fingering', 'sport', 'dk', 'worsted', 'bulky', 'super_bulky', 'jumbo');
    CREATE TYPE ${isolatedSchema}.general_color AS ENUM ('red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black', 'gray', 'white', 'cream', 'multi');
    CREATE TYPE ${isolatedSchema}.catalog_field AS ENUM ('brand', 'sub_brand', 'color');
    CREATE TYPE ${isolatedSchema}.catalog_review_status AS ENUM ('open', 'renamed', 'kept');
    CREATE TYPE ${isolatedSchema}.skein_suggestion_status AS ENUM ('pending', 'accepted', 'dismissed');
    CREATE TABLE ${isolatedSchema}.yarn_brands (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      match_key text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX yarn_brands_match_key ON ${isolatedSchema}.yarn_brands (match_key);
    CREATE TABLE ${isolatedSchema}.yarn_lines (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      brand_id uuid NOT NULL REFERENCES ${isolatedSchema}.yarn_brands(id) ON DELETE CASCADE,
      name text NOT NULL,
      match_key text NOT NULL,
      blend jsonb NOT NULL DEFAULT '[]'::jsonb,
      link text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX yarn_lines_brand_match_key ON ${isolatedSchema}.yarn_lines (brand_id, match_key);
    CREATE TABLE ${isolatedSchema}.yarn_colors (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      line_id uuid NOT NULL REFERENCES ${isolatedSchema}.yarn_lines(id) ON DELETE CASCADE,
      name text NOT NULL,
      match_key text NOT NULL,
      general_color ${isolatedSchema}.general_color,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX yarn_colors_line_match_key ON ${isolatedSchema}.yarn_colors (line_id, match_key);
    CREATE TABLE ${isolatedSchema}.stash_yarns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      brand_id uuid NOT NULL REFERENCES ${isolatedSchema}.yarn_brands(id),
      line_id uuid REFERENCES ${isolatedSchema}.yarn_lines(id),
      color_id uuid REFERENCES ${isolatedSchema}.yarn_colors(id),
      brand text NOT NULL,
      sub_brand text,
      color text,
      general_color ${isolatedSchema}.general_color,
      weight ${isolatedSchema}.yarn_weight,
      blend jsonb NOT NULL DEFAULT '[]'::jsonb,
      brand_link text,
      photo_path text,
      skeins_purchased double precision,
      skeins_left double precision,
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE ${isolatedSchema}.project_yarns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id uuid NOT NULL REFERENCES ${isolatedSchema}.projects(id) ON DELETE CASCADE,
      position integer NOT NULL,
      stash_yarn_id uuid REFERENCES ${isolatedSchema}.stash_yarns(id) ON DELETE SET NULL,
      brand text,
      sub_brand text,
      color text,
      held_together boolean NOT NULL DEFAULT false,
      skeins_used double precision
    );
    CREATE TABLE ${isolatedSchema}.skein_suggestions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      stash_yarn_id uuid NOT NULL REFERENCES ${isolatedSchema}.stash_yarns(id) ON DELETE CASCADE,
      project_id uuid NOT NULL REFERENCES ${isolatedSchema}.projects(id) ON DELETE CASCADE,
      skeins_used double precision NOT NULL,
      status ${isolatedSchema}.skein_suggestion_status NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX skein_suggestions_yarn_project ON ${isolatedSchema}.skein_suggestions (stash_yarn_id, project_id);
    CREATE TABLE ${isolatedSchema}.catalog_reviews (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      requester_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      stash_yarn_id uuid REFERENCES ${isolatedSchema}.stash_yarns(id) ON DELETE SET NULL,
      field ${isolatedSchema}.catalog_field NOT NULL,
      catalog_id uuid NOT NULL,
      current_name text NOT NULL,
      suggested_name text NOT NULL,
      note text,
      status ${isolatedSchema}.catalog_review_status NOT NULL DEFAULT 'open',
      reviewer_note text,
      created_at timestamptz NOT NULL DEFAULT now(),
      resolved_at timestamptz
    );
    CREATE TYPE ${isolatedSchema}.fabric_type AS ENUM ('cotton', 'linen', 'jersey', 'denim', 'silk', 'wool', 'polyester', 'blend', 'other', 'canvas', 'chambray', 'chiffon', 'corduroy', 'crepe', 'flannel', 'fleece', 'french_terry', 'rib_knit', 'satin', 'tulle', 'velvet', 'viscose');
    CREATE TYPE ${isolatedSchema}.fabric_construction AS ENUM ('woven', 'knit');
    CREATE TYPE ${isolatedSchema}.fabric_print AS ENUM ('solid', 'floral', 'stripe', 'check', 'dots', 'geometric', 'abstract', 'animal', 'novelty', 'ankara', 'batik', 'botanical', 'camo', 'chevron', 'damask', 'houndstooth', 'ikat', 'ombre', 'paisley', 'tie_dye', 'toile', 'other');
    CREATE TYPE ${isolatedSchema}.fabric_unit AS ENUM ('meters', 'yards');
    CREATE TABLE ${isolatedSchema}.stash_fabrics (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      fabric_type ${isolatedSchema}.fabric_type NOT NULL,
      construction ${isolatedSchema}.fabric_construction,
      print ${isolatedSchema}.fabric_print,
      general_color ${isolatedSchema}.general_color,
      unit ${isolatedSchema}.fabric_unit NOT NULL DEFAULT 'meters',
      amount double precision,
      amount_left double precision,
      width double precision,
      pre_washed boolean,
      care_wash text,
      care_bleach text,
      care_dry text,
      care_iron text,
      care_dry_clean text,
      brand text,
      notes text,
      photo_paths text[] NOT NULL DEFAULT '{}'::text[],
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `;
}

// The Sewing room pattern and project tables. Needs stash_fabrics and the project_status type.
export function sewingTablesSql(isolatedSchema: string): string {
  return `
    CREATE TYPE ${isolatedSchema}.sewing_stage AS ENUM ('prep', 'cut', 'sew', 'fit', 'finish');
    CREATE TYPE ${isolatedSchema}.sewing_needle_type AS ENUM ('universal', 'ballpoint', 'stretch', 'jeans', 'microtex', 'quilting', 'leather', 'topstitch', 'embroidery', 'metallic');
    CREATE TYPE ${isolatedSchema}.sewing_pattern_type AS ENUM ('dress', 'top', 'shirt', 'skirt', 'trousers', 'shorts', 'jumpsuit', 'jacket', 'coat', 'knitwear', 'lingerie', 'swimwear', 'activewear', 'sleepwear', 'menswear', 'kids', 'baby', 'bag', 'accessories', 'quilt', 'home', 'costume', 'other');
    CREATE TYPE ${isolatedSchema}.sewing_pattern_format AS ENUM ('paper', 'pdf', 'magazine', 'self_drafted');
    CREATE TABLE ${isolatedSchema}.sewing_patterns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      name text NOT NULL,
      designer text,
      pattern_type ${isolatedSchema}.sewing_pattern_type,
      format ${isolatedSchema}.sewing_pattern_format,
      sizes text,
      notes text,
      photo_path text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE ${isolatedSchema}.sewing_projects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      title text NOT NULL,
      status ${isolatedSchema}.project_status NOT NULL DEFAULT 'planning',
      stage ${isolatedSchema}.sewing_stage NOT NULL DEFAULT 'prep',
      pattern_id uuid REFERENCES ${isolatedSchema}.sewing_patterns(id) ON DELETE SET NULL,
      pattern_name text,
      pattern_designer text,
      size_made text,
      fit_changes text,
      needle_type ${isolatedSchema}.sewing_needle_type,
      needle_size text,
      thread_color ${isolatedSchema}.general_color,
      notes text,
      completed_at date,
      total_spend_cents integer,
      hours_spent double precision,
      card_photo_entry_id uuid,
      card_photo_fabric_id uuid,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE ${isolatedSchema}.sewing_project_fabrics (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id uuid NOT NULL REFERENCES ${isolatedSchema}.sewing_projects(id) ON DELETE CASCADE,
      stash_fabric_id uuid NOT NULL REFERENCES ${isolatedSchema}.stash_fabrics(id) ON DELETE CASCADE,
      amount_used double precision,
      position integer NOT NULL DEFAULT 0
    );
  `;
}

export function sewingToolsSql(isolatedSchema: string): string {
  return `
    CREATE TYPE ${isolatedSchema}.sewing_tool_section AS ENUM ('notions', 'kit');
    CREATE TYPE ${isolatedSchema}.sewing_tool_category AS ENUM (
      'zip', 'button', 'snap', 'hook_and_eye', 'hook_and_loop', 'magnetic_clasp', 'toggle', 'elastic', 'bias_tape', 'ribbon', 'lace', 'piping', 'cord', 'twill_tape', 'buckle', 'd_ring', 'eyelet', 'rivet', 'interfacing', 'boning', 'batting', 'stabilizer', 'fusible_web', 'thread', 'label', 'machine', 'presser_foot', 'needle', 'scissors', 'ruler', 'other'
    );
    CREATE TABLE ${isolatedSchema}.sewing_tools (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      section ${isolatedSchema}.sewing_tool_section NOT NULL,
      category ${isolatedSchema}.sewing_tool_category NOT NULL,
      name text NOT NULL,
      quantity integer,
      size text,
      color text,
      brand text,
      notes text,
      photo_path text,
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `;
}

// Tools listed on sewing projects. Needs sewing_projects and sewing_tools.
export function sewingProjectToolsSql(isolatedSchema: string): string {
  return `
    CREATE TABLE ${isolatedSchema}.sewing_project_tools (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id uuid NOT NULL REFERENCES ${isolatedSchema}.sewing_projects(id) ON DELETE CASCADE,
      sewing_tool_id uuid NOT NULL REFERENCES ${isolatedSchema}.sewing_tools(id) ON DELETE CASCADE,
      position integer NOT NULL DEFAULT 0
    );
  `;
}

// Machine settings on sewing projects. Needs sewing_projects.
export function sewingProjectMachineSettingsSql(isolatedSchema: string): string {
  return `
    CREATE TYPE ${isolatedSchema}.sewing_stitch AS ENUM (
      'straight', 'zigzag', 'three_step_zigzag', 'stretch', 'overlock', 'blind_hem', 'buttonhole', 'decorative'
    );
    CREATE TYPE ${isolatedSchema}.sewing_presser_foot AS ENUM (
      'all_purpose', 'zipper', 'walking', 'buttonhole', 'blind_hem', 'rolled_hem', 'quarter_inch', 'open_toe', 'non_stick'
    );
    CREATE TABLE ${isolatedSchema}.sewing_project_machine_settings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id uuid NOT NULL REFERENCES ${isolatedSchema}.sewing_projects(id) ON DELETE CASCADE,
      name text,
      stitch ${isolatedSchema}.sewing_stitch,
      stitch_length double precision,
      stitch_width double precision,
      tension double precision,
      presser_foot ${isolatedSchema}.sewing_presser_foot,
      notes text,
      position integer NOT NULL DEFAULT 0
    );
  `;
}

// Dated notes on sewing projects. Needs sewing_projects.
export function sewingProjectEntriesSql(isolatedSchema: string): string {
  return `
    CREATE TABLE ${isolatedSchema}.sewing_project_entries (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id uuid NOT NULL REFERENCES ${isolatedSchema}.sewing_projects(id) ON DELETE CASCADE,
      notes text NOT NULL,
      photo_path text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `;
}

export function yarnToolsSql(isolatedSchema: string): string {
  return `
    CREATE TYPE ${isolatedSchema}.yarn_tool_section AS ENUM ('hooks', 'needles', 'notions');
    CREATE TYPE ${isolatedSchema}.yarn_tool_material AS ENUM ('aluminium', 'steel', 'bamboo', 'wood', 'plastic', 'ergonomic');
    CREATE TYPE ${isolatedSchema}.yarn_notion_type AS ENUM (
      'stitch_markers', 'tapestry_needles', 'row_counter', 'cable_needles', 'scissors', 'measuring_tape', 'blocking_mats', 'blocking_pins', 'yarn_swift', 'ball_winder', 'other'
    );
    CREATE TABLE ${isolatedSchema}.yarn_tools (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      section ${isolatedSchema}.yarn_tool_section NOT NULL,
      size text,
      needle_type text,
      cable_length text,
      material ${isolatedSchema}.yarn_tool_material,
      notion_type ${isolatedSchema}.yarn_notion_type,
      name text,
      quantity integer,
      brand text,
      notes text,
      photo_path text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `;
}

// The weekly goal's activity log (lib/db/src/schema/habits.ts).
export function craftActivitySql(isolatedSchema: string): string {
  return `
    CREATE TYPE ${isolatedSchema}.studio AS ENUM ('yarn', 'sewing');
    CREATE TABLE ${isolatedSchema}.craft_activity (
      user_id text NOT NULL REFERENCES ${isolatedSchema}.users(id) ON DELETE CASCADE,
      studio ${isolatedSchema}.studio NOT NULL,
      hour timestamptz NOT NULL,
      PRIMARY KEY (user_id, studio, hour)
    );
  `;
}
